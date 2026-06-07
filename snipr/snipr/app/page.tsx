"use client";

import { useEffect, useState } from "react";

const usd = (c: number) => `$${(c / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

type Listing = {
  id: string; title: string; url: string; imageUrl?: string;
  price: number; isAuction: boolean; bidCount: number; endsAt?: string;
  sellerName?: string; sellerScore?: number; authGuarantee: boolean;
  projResale: number; projProfit: number; projRoi: number; settleForecast?: number;
  source: string;
};
type Hunt = {
  id: string; query: string; category: string; targetBuyPrice: number;
  minProfit: number; active: boolean; listings: Listing[];
};

export default function Page() {
  const [hunts, setHunts] = useState<Hunt[]>([]);
  const [tab, setTab] = useState<"hunt" | "evolve">("hunt");

  async function load() {
    const r = await fetch("/api/alerts").then((x) => x.json());
    setHunts(r.hunts ?? []);
  }
  useEffect(() => { load(); }, []);

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <header className="flex items-center justify-between border-b border-stone-200 pb-5">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight">Snipr</span>
          <span className="rounded-full bg-lime-200 px-2 py-0.5 text-xs font-semibold text-lime-900">
            undervalued
          </span>
        </div>
        <nav className="flex gap-1 rounded-lg bg-stone-100 p-1 text-sm">
          {(["hunt", "evolve"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1.5 font-medium capitalize transition ${
                tab === t ? "bg-white shadow-sm" : "text-stone-500 hover:text-stone-900"
              }`}
            >
              {t === "hunt" ? "Hunts" : "Evolve"}
            </button>
          ))}
        </nav>
      </header>

      {tab === "hunt" ? (
        <HuntView hunts={hunts} reload={load} />
      ) : (
        <EvolveView />
      )}
    </main>
  );
}

function HuntView({ hunts, reload }: { hunts: Hunt[]; reload: () => void }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("watches");
  const [target, setTarget] = useState(2000);
  const [minProfit, setMinProfit] = useState(500);
  const [busy, setBusy] = useState(false);

  async function createHunt() {
    setBusy(true);
    await fetch("/api/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: q, category: cat,
        targetBuyPrice: target * 100, minProfit: minProfit * 100,
        sources: ["ebay"], includeAuctions: true, emailAlerts: true, smsAlerts: true,
      }),
    });
    setQ(""); setBusy(false); reload();
  }

  async function scanNow(id: string) {
    await fetch("/api/scan", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ huntId: id }),
    });
    reload();
  }

  return (
    <div className="py-7">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-stone-500">
          New hunt
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <input
            value={q} onChange={(e) => setQ(e.target.value)}
            placeholder='e.g. "diver watch like a Submariner"'
            className="md:col-span-5 rounded-lg border border-stone-300 px-3 py-2 text-sm outline-none focus:border-lime-500"
          />
          <select
            value={cat} onChange={(e) => setCat(e.target.value)}
            className="md:col-span-3 rounded-lg border border-stone-300 px-3 py-2 text-sm"
          >
            {["watches","sneakers","handbags","cameras","guitars","electronics","tools"].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <label className="md:col-span-2 flex items-center gap-1 rounded-lg border border-stone-300 px-3 text-sm">
            <span className="text-stone-400">≤$</span>
            <input type="number" value={target} onChange={(e) => setTarget(+e.target.value)}
              className="w-full py-2 outline-none" />
          </label>
          <label className="md:col-span-2 flex items-center gap-1 rounded-lg border border-stone-300 px-3 text-sm">
            <span className="text-stone-400">+$</span>
            <input type="number" value={minProfit} onChange={(e) => setMinProfit(+e.target.value)}
              className="w-full py-2 outline-none" />
          </label>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <p className="text-xs text-stone-400">
            Alert me when something under {usd(target * 100)} projects ≥ {usd(minProfit * 100)} profit. Email + SMS on.
          </p>
          <button
            onClick={createHunt} disabled={busy || !q}
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-40"
          >
            {busy ? "Saving…" : "Start sniping"}
          </button>
        </div>
      </div>

      <div className="mt-8 space-y-8">
        {hunts.length === 0 && (
          <p className="py-12 text-center text-sm text-stone-400">No hunts yet. Start one above.</p>
        )}
        {hunts.map((h) => (
          <section key={h.id}>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-semibold">{h.query}</h3>
                <p className="text-xs text-stone-400">
                  {h.category} · ≤{usd(h.targetBuyPrice)} · {h.listings.length} found
                  {h.active ? "" : " · expired"}
                </p>
              </div>
              <button onClick={() => scanNow(h.id)}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium hover:bg-stone-50">
                Scan now
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {h.listings.map((l) => <DealCard key={l.id} l={l} />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function DealCard({ l }: { l: Listing }) {
  const good = l.projProfit > 0;
  return (
    <a href={l.url} target="_blank"
       className="group overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm transition hover:shadow-md">
      <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100">
        {l.imageUrl && <img src={l.imageUrl} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />}
      </div>
      <div className="space-y-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <p className="line-clamp-2 text-sm font-medium leading-snug">{l.title}</p>
          {l.authGuarantee && (
            <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">✓ Auth</span>
          )}
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-lg font-bold">{usd(l.price)}</span>
          {l.isAuction && (
            <span className="text-xs text-stone-400">{l.bidCount} bids{l.settleForecast ? ` · ~${usd(l.settleForecast)}` : ""}</span>
          )}
        </div>
        <div className="flex items-center justify-between rounded-lg bg-stone-50 px-2.5 py-1.5 text-xs">
          <span className="text-stone-500">resale ~{usd(l.projResale)}</span>
          <span className={`font-bold ${good ? "text-lime-700" : "text-stone-400"}`}>
            {good ? "+" : ""}{usd(l.projProfit)} ({Math.round(l.projRoi * 100)}%)
          </span>
        </div>
        <p className="text-[11px] text-stone-400">
          {l.source} · {l.sellerName ?? "seller"}{l.sellerScore ? ` · ${Math.round(l.sellerScore * 100)}%` : ""}
        </p>
      </div>
    </a>
  );
}

function EvolveView() {
  const [config, setConfig] = useState<any>(null);
  const [instr, setInstr] = useState("");
  const [log, setLog] = useState<{ note: string; ok: boolean; detail?: string }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/evolve").then((r) => r.json()).then((d) => setConfig(d.config));
  }, []);

  async function evolve() {
    setBusy(true);
    const r = await fetch("/api/evolve", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ instruction: instr }),
    });
    const d = await r.json();
    if (r.ok) {
      setConfig(d.config);
      setLog((p) => [{ note: instr, ok: true, detail: JSON.stringify(d.patch) }, ...p]);
    } else {
      setLog((p) => [{ note: instr, ok: false, detail: d.reason ?? d.error }, ...p]);
    }
    setInstr(""); setBusy(false);
  }

  return (
    <div className="grid grid-cols-1 gap-6 py-7 lg:grid-cols-2">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Evolution console</h2>
        <p className="mt-1 text-xs text-stone-400">
          Tell the app what to change in plain English. It writes a validated config patch — no code is executed. Anything needing real code opens a reviewed PR instead.
        </p>
        <textarea
          value={instr} onChange={(e) => setInstr(e.target.value)}
          placeholder='e.g. "switch to dark mode and only alert me above 80% ROI"'
          className="mt-4 h-24 w-full resize-none rounded-lg border border-stone-300 p-3 text-sm outline-none focus:border-lime-500"
        />
        <button onClick={evolve} disabled={busy || !instr}
          className="mt-3 w-full rounded-lg bg-stone-900 py-2 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-40">
          {busy ? "Thinking…" : "Apply change"}
        </button>
        <div className="mt-4 space-y-2">
          {log.map((e, i) => (
            <div key={i} className={`rounded-lg border p-2 text-xs ${e.ok ? "border-lime-200 bg-lime-50" : "border-amber-200 bg-amber-50"}`}>
              <p className="font-medium">{e.ok ? "✓" : "⚠"} {e.note}</p>
              {e.detail && <p className="mt-0.5 font-mono text-[10px] text-stone-500">{e.detail}</p>}
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-2xl border border-stone-200 bg-stone-900 p-5 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-400">Live config</h2>
        <pre className="mt-3 overflow-auto text-xs leading-relaxed text-lime-300">
          {config ? JSON.stringify(config, null, 2) : "loading…"}
        </pre>
      </div>
    </div>
  );
}
