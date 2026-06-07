// lib/scan.ts
import { prisma } from "./db";
import { adapters, type SourceListing } from "./sources";
import { project, sellerRank, type Comp } from "./projection";
import { fireAlert } from "./alerts";

export type ScanResult = {
  huntId: string;
  found: number;
  qualified: number;
  alerted: number;
};

// One scan pass for a single hunt: query each source, score every listing,
// persist, and fire alerts for anything that clears the profit/ROI gate.
export async function scanHunt(huntId: string): Promise<ScanResult> {
  const hunt = await prisma.hunt.findUnique({ where: { id: huntId } });
  if (!hunt || !hunt.active) return { huntId, found: 0, qualified: 0, alerted: 0 };

  const comps: Comp[] = await prisma.comp.findMany({
    where: { category: hunt.category },
    orderBy: { soldAt: "desc" },
    take: 200,
  });

  const sources = hunt.sources.split(",").map((s) => s.trim()).filter(Boolean);
  const raw: SourceListing[] = [];
  for (const name of sources) {
    const adapter = adapters[name];
    if (!adapter) continue;
    try {
      const items = await adapter.search({
        query: hunt.query,
        maxPrice: hunt.targetBuyPrice,
        includeAuctions: hunt.includeAuctions,
      });
      raw.push(...items);
    } catch (e) {
      console.error(`source ${name} failed for hunt ${huntId}`, e);
    }
  }

  let qualified = 0;
  let alerted = 0;

  // rank by seller quality so the best-sourced deal surfaces first
  raw.sort((a, b) => sellerRank(b) - sellerRank(a));

  for (const item of raw) {
    const proj = project(item, comps);
    const passProfit = proj.projProfit >= hunt.minProfit;
    const passRoi = hunt.minRoi > 0 ? proj.projRoi >= hunt.minRoi : true;
    const passResale = proj.projResale >= hunt.minResale;
    const qualifies = passProfit && passRoi && passResale;

    const saved = await prisma.listing.upsert({
      where: { source_externalId: { source: item.source, externalId: item.externalId } },
      create: {
        huntId,
        source: item.source,
        externalId: item.externalId,
        title: item.title,
        url: item.url,
        imageUrl: item.imageUrl,
        price: item.price,
        isAuction: item.isAuction,
        bidCount: item.bidCount,
        endsAt: item.endsAt ?? null,
        sellerName: item.sellerName,
        sellerScore: item.sellerScore,
        authGuarantee: item.authGuarantee ?? false,
        projResale: proj.projResale,
        projProfit: proj.projProfit,
        projRoi: proj.projRoi,
        settleForecast: proj.settleForecast,
      },
      update: {
        price: item.price,
        bidCount: item.bidCount,
        projResale: proj.projResale,
        projProfit: proj.projProfit,
        projRoi: proj.projRoi,
        settleForecast: proj.settleForecast,
      },
    });

    if (qualifies) {
      qualified++;
      if (!saved.alerted) {
        await fireAlert({
          huntId,
          listingId: saved.id,
          title: item.title,
          url: item.url,
          price: item.price,
          projResale: proj.projResale,
          projProfit: proj.projProfit,
          projRoi: proj.projRoi,
          source: item.source,
          isAuction: item.isAuction,
          email: hunt.emailAlerts,
          sms: hunt.smsAlerts,
        });
        alerted++;
      }
    }
  }

  return { huntId, found: raw.length, qualified, alerted };
}
