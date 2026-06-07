// app/api/evolve/route.ts
// SAFE self-editing. The LLM may ONLY emit a JSON patch to the known config schema.
// No code is generated or executed. The patch is validated against ConfigSchema
// (which enforces every bound), versioned for rollback, then applied. If the model
// returns anything that doesn't validate, we reject it and change nothing.

import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/db";
import { ConfigSchema, DEFAULT_CONFIG, applyPatch, type AppConfig } from "@/lib/config";

export const runtime = "nodejs";

async function currentConfig(): Promise<AppConfig> {
  const latest = await prisma.configVersion.findFirst({ orderBy: { createdAt: "desc" } });
  return (latest?.config as AppConfig) ?? DEFAULT_CONFIG;
}

export async function GET() {
  return Response.json({ config: await currentConfig() });
}

export async function POST(req: Request) {
  const { instruction } = await req.json();
  if (!instruction || typeof instruction !== "string") {
    return Response.json({ error: "instruction required" }, { status: 400 });
  }

  const config = await currentConfig();
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  // The model sees the schema shape + current config and must return ONLY a patch.
  const system =
    "You translate a plain-English instruction into a JSON config patch for an app. " +
    "Output ONLY a JSON object (no prose, no code fences) containing the keys that " +
    "should change. You may only use keys that exist in the current config. Money " +
    "fields are integer cents. Never invent keys. If the instruction can't be " +
    'expressed as a config change, return {"_unsupported": true} with a "_reason".';

  const msg = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    system,
    messages: [
      {
        role: "user",
        content:
          `Current config:\n${JSON.stringify(config, null, 2)}\n\n` +
          `Instruction: ${instruction}\n\nReturn the JSON patch.`,
      },
    ],
  });

  const text = msg.content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("")
    .replace(/```json|```/g, "")
    .trim();

  let patch: unknown;
  try {
    patch = JSON.parse(text);
  } catch {
    return Response.json({ error: "model did not return valid JSON", raw: text }, { status: 422 });
  }

  if ((patch as any)?._unsupported) {
    // This is where a real "needs new code" request would branch off to open a PR.
    return Response.json(
      {
        error: "not a config change",
        reason: (patch as any)._reason ?? "needs code, not config",
        hint: "Code-level changes open a reviewed pull request instead of applying live.",
      },
      { status: 422 }
    );
  }

  // Validate the MERGED result. Out-of-bounds or unknown keys throw here -> rejected.
  let next: AppConfig;
  try {
    next = applyPatch(config, patch);
  } catch (e: any) {
    return Response.json(
      { error: "patch failed validation", detail: e?.errors ?? String(e) },
      { status: 422 }
    );
  }

  const version = await prisma.configVersion.create({
    data: { patch: patch as any, config: next as any, note: instruction },
  });

  return Response.json({ config: next, patch, versionId: version.id });
}

// Roll back to a previous version.
export async function DELETE(req: Request) {
  const { versionId } = await req.json();
  const v = await prisma.configVersion.findUnique({ where: { id: versionId } });
  if (!v) return Response.json({ error: "version not found" }, { status: 404 });
  const restored = await prisma.configVersion.create({
    data: { patch: { _rollbackTo: versionId } as any, config: v.config as any, note: `rollback to ${versionId}` },
  });
  return Response.json({ config: restored.config });
}
