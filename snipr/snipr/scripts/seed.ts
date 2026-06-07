// scripts/seed.ts
import { prisma } from "../lib/db";

// Sample sold-comp history so the projection engine has something to work with on
// day one. Categories chosen for wide buy/resell spreads (undervalued flips).
const SEED: Record<string, [string, number][]> = {
  // model name, typical used resale in dollars
  watches: [
    ["Seiko SKX007", 280], ["Tudor Black Bay", 2600], ["Omega Seamaster", 3400],
    ["Hamilton Khaki Field", 360], ["Citizen Eco-Drive", 190],
  ],
  sneakers: [
    ["Jordan 1 Chicago", 420], ["Yeezy 350 Zebra", 230], ["New Balance 990v5", 160],
    ["Dunk Low Panda", 130], ["Travis Scott Jordan", 1100],
  ],
  handbags: [
    ["Coach Tabby", 240], ["Longchamp Le Pliage", 95], ["Gucci Marmont", 1400],
    ["Polene Numero Un", 380], ["Mansur Gavriel Bucket", 260],
  ],
  cameras: [
    ["Fujifilm X100V", 1300], ["Canon AE-1", 220], ["Sony A7 III", 1100],
    ["Contax T2", 900], ["Olympus OM-1", 180],
  ],
  guitars: [
    ["Fender Player Strat", 600], ["Squier CV Tele", 320], ["Epiphone Les Paul", 380],
    ["Yamaha FG800", 180], ["Gibson SG", 1100],
  ],
  electronics: [
    ["RTX 3080", 380], ["Steam Deck OLED", 420], ["iPad Air M2", 480],
    ["Sony WH-1000XM4", 180], ["Kindle Oasis", 130],
  ],
  tools: [
    ["Festool TS55", 420], ["Snap-on ratchet set", 260], ["DeWalt table saw", 380],
    ["Milwaukee M18 kit", 340], ["Vintage Stanley plane", 120],
  ],
};

async function main() {
  await prisma.comp.deleteMany();
  const now = Date.now();
  const rows: any[] = [];
  for (const [category, models] of Object.entries(SEED)) {
    for (const [model, base] of models) {
      // 8 fake sold comps per model, scattered over the last ~6 months with noise
      for (let i = 0; i < 8; i++) {
        const noise = 1 + (Math.random() - 0.5) * 0.2; // +/-10%
        rows.push({
          category,
          model,
          soldPrice: Math.round(base * 100 * noise),
          soldAt: new Date(now - Math.random() * 180 * 86_400_000),
          condition: "used",
        });
      }
    }
  }
  await prisma.comp.createMany({ data: rows });
  console.log(`Seeded ${rows.length} comps across ${Object.keys(SEED).length} categories.`);
}

main().then(() => process.exit(0));
