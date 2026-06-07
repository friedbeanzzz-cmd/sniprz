// app/api/scan/route.ts  (manually trigger a scan for one hunt, e.g. from the UI)
import { scanHunt } from "@/lib/scan";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const { huntId } = await req.json();
  if (!huntId) return Response.json({ error: "huntId required" }, { status: 400 });
  const result = await scanHunt(huntId);
  return Response.json(result);
}
