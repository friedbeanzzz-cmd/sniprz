// scripts/worker.ts
// The sniping loop. Run as a long-lived process or a scheduled job.
import { prisma } from "../lib/db";
import { scanHunt } from "../lib/scan";

const FLOOR_SECONDS = 15; // hard floor so we never hammer a source
const interval = Math.max(
  FLOOR_SECONDS,
  Number(process.env.SCAN_INTERVAL_SECONDS ?? 30)
);

async function pass() {
  // expire finished hunts
  await prisma.hunt.updateMany({
    where: { active: true, expiresAt: { lt: new Date() } },
    data: { active: false },
  });

  const hunts = await prisma.hunt.findMany({ where: { active: true } });
  if (hunts.length === 0) {
    console.log(`[${new Date().toISOString()}] no active hunts`);
    return;
  }
  for (const h of hunts) {
    try {
      const r = await scanHunt(h.id);
      console.log(
        `[${new Date().toISOString()}] hunt ${h.id}: found ${r.found}, qualified ${r.qualified}, alerted ${r.alerted}`
      );
    } catch (e) {
      console.error(`hunt ${h.id} scan error`, e);
    }
  }
}

async function main() {
  console.log(`Snipr worker up. Scanning every ${interval}s.`);
  // run immediately, then on interval
  await pass();
  setInterval(pass, interval * 1000);
}

main();
