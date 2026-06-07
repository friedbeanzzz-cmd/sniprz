# Snipr — undervalued-asset deal sniper

A full-stack app that hunts mispriced listings across marketplaces, projects resale
value, and fires email + SMS alerts when a deal clears your profit threshold. Built
for **cross-category undervalued flips** — watches, sneakers, handbags, cameras,
guitars, GPUs, vintage tools, anything where the spread between "buy" and "resell"
is wide.

This is a deployable codebase, not a demo. You bring API keys; it does real scanning,
real projections, and real alerts.

---

## What it does

1. **Target-price AI search.** You describe what you want and a target buy price.
   The matcher finds comparable listings and ranks sellers by reputation +
   authenticity guarantee.
2. **Spread projection.** For each listing it estimates resale value from comp
   history, then computes projected profit, ROI, and (for auctions) a settle-price
   forecast from current bid, bid count, and time remaining.
3. **Continuous sniping.** A worker polls your saved hunts on an interval (default
   30s, configurable, with a hard floor to respect rate limits) for a fixed window.
4. **Alerts.** When a listing beats your threshold, you get email (Resend/SendGrid)
   and SMS (Twilio). Each alert is sent once per listing (dedup).
5. **Auctions + estate sales.** Pluggable source adapters: eBay (official Browse
   API), plus a generic adapter pattern for estate-sale aggregators.
6. **Evolution console (safe self-editing).** See the dedicated section below —
   this is NOT remote-code execution.

---

## The "evolution / self-repairing" feature — read this

You asked for the app to rewrite itself from plain-English instructions, the way an
AI edits code live. Doing that by having the **running app** generate and `eval()`
its own code is remote-code execution — the single most dangerous bug class there is.
Anyone who can type in the box (or inject a string into it) owns your server. I won't
ship that.

Here's the version that gives you the same loop without the footgun:

- **Config-level evolution (runtime, safe).** Most "change this" requests are really
  configuration: ranking weights, profit thresholds, scan interval, which sources are
  on, card density, theme, visible columns. The evolution console translates your
  instruction into a *validated config patch* (via an LLM that can ONLY emit JSON
  matching a strict schema). The patch is schema-checked, diffed, shown to you, and
  applied to a database row. No code is generated or executed. This is reversible
  (every patch is versioned; one click rolls back). This covers the large majority of
  "make it do X" asks and updates live.

- **Code-level evolution (PR, safe).** For requests that genuinely need new code, the
  console opens a branch, asks the LLM for a unified diff, runs it through lint +
  typecheck + tests in CI, and opens a **pull request** for you to review and merge.
  The app proposes; a human (or your CI gate) disposes. "Self-repairing" becomes
  "auto-opens a fix PR when a source adapter starts failing," which is the actually
  useful version.

So: live evolution for config, gated evolution for code. Same feel, no RCE.

---

## Stack

- **Next.js (App Router)** + React + TypeScript
- **Tailwind** for styling (clean, dense-but-calm marketplace aesthetic)
- **Prisma + Postgres** for hunts, listings, alerts, and config versions
- **Resend** (email) + **Twilio** (SMS)
- **Anthropic API** for the target-price matcher and the evolution console
- A **worker** (`scripts/worker.ts`) that runs scans on an interval — deploy it as a
  cron job, a long-running process, or a serverless scheduled function

---

## Setup

```bash
cp .env.example .env        # fill in keys
npm install
npx prisma migrate dev      # creates tables
npm run seed                # loads sample comps/categories
npm run dev                 # app on http://localhost:3000
npm run worker              # in a second terminal: the scanner loop
```

### Required keys (`.env`)

| Var | Purpose |
|-----|---------|
| `DATABASE_URL` | Postgres connection string |
| `ANTHROPIC_API_KEY` | matcher + evolution console |
| `EBAY_CLIENT_ID` / `EBAY_CLIENT_SECRET` | eBay Browse API (auctions + buy-now) |
| `RESEND_API_KEY` | email alerts |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM` | SMS alerts |
| `ALERT_EMAIL` / `ALERT_PHONE` | where alerts go |

eBay credentials: register a free app at developer.ebay.com. The estate-sale adapter
is a stub — point it at whatever aggregator you have access to; the interface is in
`lib/sources/`.

---

## Legal / etiquette note

Scrape only what you're allowed to. Use official APIs where they exist (eBay does).
Respect each site's robots.txt and rate limits — the worker has a per-source throttle
for exactly this reason. Bid sniping is allowed on eBay but some auction platforms
forbid it; check terms before pointing an adapter at them.
