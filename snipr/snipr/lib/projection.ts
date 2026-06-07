// lib/projection.ts
// Turns a raw listing + comp history into a profit projection.
// All money is in integer cents.

export type Comp = { soldPrice: number; soldAt: Date; condition: string };

export type RawListing = {
  price: number; // current price or current bid
  isAuction: boolean;
  bidCount: number;
  endsAt?: Date | null;
  sellerScore?: number | null; // 0..1
  authGuarantee?: boolean;
};

export type Projection = {
  projResale: number;
  projProfit: number;
  projRoi: number;
  settleForecast: number | null;
  confidence: number; // 0..1, based on comp count + recency
};

// Robust resale estimate: trimmed mean of recent comps, recency-weighted,
// nudged toward the median so a single outlier sale can't blow it up.
export function estimateResale(comps: Comp[], now = new Date()): { value: number; confidence: number } {
  if (comps.length === 0) return { value: 0, confidence: 0 };

  const HALF_LIFE_DAYS = 120;
  const weighted = comps
    .map((c) => {
      const ageDays = (now.getTime() - c.soldAt.getTime()) / 86_400_000;
      const w = Math.pow(0.5, ageDays / HALF_LIFE_DAYS);
      return { price: c.soldPrice, w };
    })
    .sort((a, b) => a.price - b.price);

  // trim extreme 10% on each side before averaging
  const trim = Math.floor(weighted.length * 0.1);
  const core = weighted.slice(trim, weighted.length - trim || weighted.length);
  const totalW = core.reduce((s, x) => s + x.w, 0) || 1;
  const mean = core.reduce((s, x) => s + x.price * x.w, 0) / totalW;
  const median = core[Math.floor(core.length / 2)].price;
  const value = Math.round(0.7 * mean + 0.3 * median);

  // confidence grows with comp count and recency, caps at ~0.95
  const recentCount = comps.filter(
    (c) => (now.getTime() - c.soldAt.getTime()) / 86_400_000 < 180
  ).length;
  const confidence = Math.min(0.95, 0.25 + 0.12 * Math.log2(1 + recentCount));

  return { value, confidence };
}

// Forecast where an auction actually settles.
// Heuristic: bids compress toward the end. We model expected final as a function of
// current bid, how many bids have landed, and how much time is left (snipe pressure).
export function settleForecast(listing: RawListing, resale: number): number {
  if (!listing.isAuction || !listing.endsAt) return listing.price;

  const minsLeft = Math.max(0, (listing.endsAt.getTime() - Date.now()) / 60_000);
  // "openness": how much room is left for the price to rise (1 = wide open, 0 = basically settled)
  const timeOpenness = 1 - Math.exp(-minsLeft / 240); // ~4h to mostly open
  const bidPressure = Math.min(1, listing.bidCount / 25); // many bids => closer to true value

  // expected additional climb as a fraction of the gap to resale
  const gap = Math.max(0, resale - listing.price);
  const climbFraction = 0.15 + 0.55 * timeOpenness * (0.4 + 0.6 * bidPressure);

  return Math.round(listing.price + gap * climbFraction);
}

export function project(listing: RawListing, comps: Comp[]): Projection {
  const { value: resale, confidence } = estimateResale(comps);
  const forecast = listing.isAuction ? settleForecast(listing, resale) : null;

  // what you'll actually pay: forecast for auctions, sticker for buy-now
  const effectiveCost = listing.isAuction && forecast ? forecast : listing.price;
  const profit = resale - effectiveCost;
  const roi = effectiveCost > 0 ? profit / effectiveCost : 0;

  return {
    projResale: resale,
    projProfit: profit,
    projRoi: roi,
    settleForecast: forecast,
    confidence,
  };
}

// Seller ranking score combining reputation + authenticity guarantee.
// Used to rank otherwise-similar listings.
export function sellerRank(listing: RawListing): number {
  const rep = listing.sellerScore ?? 0.5;
  const auth = listing.authGuarantee ? 0.2 : 0;
  return Math.min(1, rep * 0.8 + auth);
}
