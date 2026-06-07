// lib/sources/index.ts
// Pluggable marketplace adapters. Add a new source by implementing SourceAdapter
// and registering it in `adapters`. The worker calls search() for each active hunt.

export type SourceListing = {
  source: string;
  externalId: string;
  title: string;
  url: string;
  imageUrl?: string;
  price: number; // cents
  isAuction: boolean;
  bidCount: number;
  endsAt?: Date | null;
  sellerName?: string;
  sellerScore?: number; // 0..1
  authGuarantee?: boolean;
};

export type SearchParams = {
  query: string;
  maxPrice: number; // cents
  includeAuctions: boolean;
};

export interface SourceAdapter {
  name: string;
  search(p: SearchParams): Promise<SourceListing[]>;
}

// ---------- eBay (official Browse API) ----------
// Uses client-credentials OAuth. Respects price ceiling and auction filter.
let ebayToken: { value: string; exp: number } | null = null;

async function ebayAuth(): Promise<string> {
  if (ebayToken && ebayToken.exp > Date.now() + 60_000) return ebayToken.value;
  const id = process.env.EBAY_CLIENT_ID!;
  const secret = process.env.EBAY_CLIENT_SECRET!;
  const basic = Buffer.from(`${id}:${secret}`).toString("base64");
  const host =
    process.env.EBAY_ENV === "sandbox"
      ? "https://api.sandbox.ebay.com"
      : "https://api.ebay.com";
  const res = await fetch(`${host}/identity/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials&scope=https://api.ebay.com/oauth/api_scope",
  });
  if (!res.ok) throw new Error(`eBay auth failed: ${res.status}`);
  const json = await res.json();
  ebayToken = { value: json.access_token, exp: Date.now() + json.expires_in * 1000 };
  return ebayToken.value;
}

const ebay: SourceAdapter = {
  name: "ebay",
  async search({ query, maxPrice, includeAuctions }) {
    const token = await ebayAuth();
    const host =
      process.env.EBAY_ENV === "sandbox"
        ? "https://api.sandbox.ebay.com"
        : "https://api.ebay.com";
    const filters = [
      `price:[..${(maxPrice / 100).toFixed(2)}]`,
      "priceCurrency:USD",
      includeAuctions
        ? "buyingOptions:{FIXED_PRICE|AUCTION}"
        : "buyingOptions:{FIXED_PRICE}",
    ].join(",");
    const url =
      `${host}/buy/browse/v1/item_summary/search` +
      `?q=${encodeURIComponent(query)}&limit=50&filter=${encodeURIComponent(filters)}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
      },
    });
    if (!res.ok) throw new Error(`eBay search failed: ${res.status}`);
    const json = await res.json();
    return (json.itemSummaries ?? []).map((it: any): SourceListing => {
      const isAuction = (it.buyingOptions ?? []).includes("AUCTION");
      const priceObj = it.currentBidPrice ?? it.price ?? { value: "0" };
      return {
        source: "ebay",
        externalId: it.itemId,
        title: it.title,
        url: it.itemWebUrl,
        imageUrl: it.image?.imageUrl,
        price: Math.round(parseFloat(priceObj.value) * 100),
        isAuction,
        bidCount: it.bidCount ?? 0,
        endsAt: it.itemEndDate ? new Date(it.itemEndDate) : null,
        sellerName: it.seller?.username,
        // map feedback % (0..100) to 0..1
        sellerScore: it.seller?.feedbackPercentage
          ? parseFloat(it.seller.feedbackPercentage) / 100
          : undefined,
        // eBay flags Authenticity Guarantee in qualifiedPrograms
        authGuarantee: (it.qualifiedPrograms ?? []).includes(
          "AUTHENTICITY_GUARANTEE"
        ),
      };
    });
  },
};

// ---------- Estate-sale aggregator (stub) ----------
// Replace the body with a real adapter for whatever aggregator you have access to.
// Many estate-sale sites have no public API — if you must scrape, honor robots.txt
// and rate limits, and prefer ones that offer feeds.
const estate: SourceAdapter = {
  name: "estate",
  async search() {
    if (!process.env.ESTATE_FEED_URL) return [];
    // Example shape for a JSON feed; adapt to your source.
    const res = await fetch(process.env.ESTATE_FEED_URL);
    if (!res.ok) return [];
    const items = await res.json();
    return (items ?? []).map(
      (it: any): SourceListing => ({
        source: "estate",
        externalId: String(it.id),
        title: it.title,
        url: it.url,
        imageUrl: it.image,
        price: Math.round(Number(it.price) * 100),
        isAuction: !!it.isAuction,
        bidCount: it.bids ?? 0,
        endsAt: it.endsAt ? new Date(it.endsAt) : null,
        sellerName: it.seller,
        sellerScore: it.sellerScore,
        authGuarantee: false,
      })
    );
  },
};

export const adapters: Record<string, SourceAdapter> = {
  ebay,
  estate,
};
