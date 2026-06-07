// app/api/alerts/route.ts  (hunts CRUD — the saved searches that drive alerts)
import { prisma } from "@/lib/db";
import { DEFAULT_CONFIG } from "@/lib/config";

export const runtime = "nodejs";

export async function GET() {
  const hunts = await prisma.hunt.findMany({
    orderBy: { createdAt: "desc" },
    include: { listings: { orderBy: { projProfit: "desc" }, take: 20 } },
  });
  return Response.json({ hunts });
}

export async function POST(req: Request) {
  const b = await req.json();
  const d = DEFAULT_CONFIG.defaults;
  const windowMin = b.scanWindowMinutes ?? d.scanWindowMinutes;
  const hunt = await prisma.hunt.create({
    data: {
      query: b.query,
      category: b.category ?? "general",
      targetBuyPrice: b.targetBuyPrice, // cents
      minResale: b.minResale ?? 0,
      minProfit: b.minProfit ?? d.minProfit,
      minRoi: b.minRoi ?? d.minRoi,
      sources: (b.sources ?? ["ebay"]).join(","),
      includeAuctions: b.includeAuctions ?? d.includeAuctions,
      emailAlerts: b.emailAlerts ?? true,
      smsAlerts: b.smsAlerts ?? false,
      expiresAt: new Date(Date.now() + windowMin * 60_000),
    },
  });
  return Response.json({ hunt });
}

export async function DELETE(req: Request) {
  const { id } = await req.json();
  await prisma.hunt.delete({ where: { id } });
  return Response.json({ ok: true });
}
