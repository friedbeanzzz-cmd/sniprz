// lib/config.ts
import { z } from "zod";

// The ENTIRE surface the evolution console is allowed to change at runtime.
// If it's not in this schema, the LLM cannot touch it — that's the safety boundary.
export const ConfigSchema = z.object({
  ranking: z.object({
    // weights used to sort qualified deals on the dashboard
    profitWeight: z.number().min(0).max(1),
    roiWeight: z.number().min(0).max(1),
    sellerWeight: z.number().min(0).max(1),
    confidenceWeight: z.number().min(0).max(1),
  }),
  defaults: z.object({
    minProfit: z.number().int().min(0), // cents
    minRoi: z.number().min(0).max(10),
    scanIntervalSeconds: z.number().int().min(15).max(3600),
    scanWindowMinutes: z.number().int().min(1).max(10080),
    includeAuctions: z.boolean(),
  }),
  sources: z.object({
    ebay: z.boolean(),
    estate: z.boolean(),
  }),
  ui: z.object({
    theme: z.enum(["light", "dark"]),
    density: z.enum(["comfortable", "compact"]),
    columns: z.array(
      z.enum(["image", "price", "resale", "profit", "roi", "seller", "ends", "source"])
    ),
    accent: z.enum(["lime", "violet", "amber", "cyan", "rose"]),
  }),
});

export type AppConfig = z.infer<typeof ConfigSchema>;

export const DEFAULT_CONFIG: AppConfig = {
  ranking: { profitWeight: 0.5, roiWeight: 0.25, sellerWeight: 0.15, confidenceWeight: 0.1 },
  defaults: {
    minProfit: 50000,
    minRoi: 0.5,
    scanIntervalSeconds: 30,
    scanWindowMinutes: 120,
    includeAuctions: true,
  },
  sources: { ebay: true, estate: false },
  ui: {
    theme: "light",
    density: "comfortable",
    columns: ["image", "price", "resale", "profit", "roi", "seller", "ends", "source"],
    accent: "lime",
  },
};

// A patch is a deep-partial of the config. We validate the MERGED result, not the
// patch alone, so a patch can never push config out of its allowed bounds.
export function applyPatch(current: AppConfig, patch: unknown): AppConfig {
  const merged = deepMerge(current, patch as Record<string, unknown>);
  return ConfigSchema.parse(merged); // throws if invalid -> caller rejects the patch
}

function deepMerge<T>(base: T, patch: Record<string, unknown>): T {
  if (typeof base !== "object" || base === null) return patch as T;
  const out: any = Array.isArray(base) ? [...(base as any)] : { ...base };
  for (const [k, v] of Object.entries(patch ?? {})) {
    if (v && typeof v === "object" && !Array.isArray(v) && typeof out[k] === "object") {
      out[k] = deepMerge(out[k], v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}
