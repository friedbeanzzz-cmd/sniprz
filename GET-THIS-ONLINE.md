# GET-THIS-ONLINE.md — the "explain it like I'm in 7th grade" guide

You have a folder of code. Right now it's like a car in boxes. These steps put the
car together and drive it onto the internet. Do them **in order**. Don't skip. If a
step says wait, wait.

There are TWO ways to do this. **Path A is the easy one — use it.** Path B is if you
want it on your own computer first.

---

# PATH A — straight to the internet (recommended)

You'll use 4 free websites. Make a free account on each as you go.

## Step 1 — Put the code on GitHub (this is just "online storage for code")

1. Go to **github.com** and make a free account.
2. Click the **+** in the top-right → **New repository**.
3. Name it `snipr`. Leave everything else alone. Click **Create repository**.
4. On the next page you'll see a link to **"uploading an existing file."** Click it.
5. Unzip the `snipr.zip` I gave you. Drag **everything inside** the folder into the
   browser window. Wait for the bar to finish. Click **Commit changes**.

✅ Your code now lives on GitHub.

## Step 2 — Get a database (this is the app's memory)

1. Go to **neon.tech** → sign up free → **Create project**.
2. It shows you a **connection string**. It starts with `postgresql://`.
3. Copy that whole string. Paste it in a notes app for a minute. This is your
   `DATABASE_URL`.

✅ You have a database.

## Step 3 — Get your "keys" (passwords that let the app use other services)

A "key" is just a long password. Collect these into your notes app. You only need
eBay + Anthropic to see it work; email/SMS can come later.

- **Anthropic** (the AI brain): console.anthropic.com → sign up → **API Keys** →
  **Create key** → copy it. That's `ANTHROPIC_API_KEY`.
- **eBay** (where it searches): developer.ebay.com → sign up → create an app →
  copy the **App ID (Client ID)** and **Cert ID (Client Secret)**. Those are
  `EBAY_CLIENT_ID` and `EBAY_CLIENT_SECRET`.

(Later, for alerts: **resend.com** gives you `RESEND_API_KEY` for email, and
**twilio.com** gives you SMS keys. Skip for now.)

## Step 4 — Put it online with Vercel (the thing that actually runs your app)

1. Go to **vercel.com** → **Sign up with GitHub** (one click).
2. Click **Add New → Project**. Pick your `snipr` repo. Click **Import**.
3. Before clicking Deploy, find the **Environment Variables** box. For each key in
   your notes, add a row: the NAME on the left, the value on the right. Add:
   - `DATABASE_URL`
   - `ANTHROPIC_API_KEY`
   - `EBAY_CLIENT_ID`
   - `EBAY_CLIENT_SECRET`
4. Click **Deploy**. Wait ~2 minutes. It gives you a link like
   `snipr-xyz.vercel.app`. **That's your live website.** 🎉

## Step 5 — Set up the database tables + sample data (one time)

The site is up but the database is empty. We tell it to build its tables.

1. In Vercel, open your project → **Settings → … → Storage**, or simpler: on your
   own computer, install **Node.js** from nodejs.org (the big green button).
2. Download your code from GitHub (green **Code** button → **Download ZIP**), unzip.
3. Open the **Terminal** (Mac: Spotlight → "Terminal". Windows: search "PowerShell").
4. Type these one line at a time, pressing Enter after each. Replace the long quote
   with YOUR database string from Step 2:
   ```
   cd Downloads/snipr        (or wherever you unzipped it)
   npm install
   ```
   Then create a file named `.env` in that folder (copy `.env.example`, rename it to
   `.env`, paste your keys in). Then:
   ```
   npx prisma migrate deploy
   npm run seed
   ```
   "migrate" = build the tables. "seed" = put in sample price history so the profit
   math works on day one.

✅ Visit your Vercel link. Make a hunt. Click **Scan now**. Deals appear.

## Step 6 — Make it scan automatically (the "every 30 seconds" part)

A website only runs when someone visits it. The auto-scanner needs to run on its own.
Easiest free option:

1. Go to **cron-job.org** → sign up free.
2. **Create cronjob.** URL: `https://YOUR-SITE.vercel.app/api/scan` (you'll point it
   at each hunt — or run the `scripts/worker.ts` on a small always-on box like a $5
   Railway/Render service if you want true 30-second loops).
3. Set it to run every few minutes. (True 30-second polling needs the worker process
   from `scripts/worker.ts` running non-stop — put that on **railway.app**: New →
   Deploy from GitHub → set start command `npm run worker` → add the same env vars.)

✅ Now it hunts while you sleep and emails/texts you when it finds a flip (once you
add the Resend + Twilio keys).

---

# PATH B — run it on your own computer first (to test)

1. Install **Node.js** from nodejs.org.
2. Unzip the folder, open Terminal, `cd` into it.
3. `cp .env.example .env` then open `.env` and paste your keys.
4. `npm install`
5. `npx prisma migrate dev`
6. `npm run seed`
7. `npm run dev` → open the link it prints (usually localhost:3000).
8. In a SECOND terminal window, same folder: `npm run worker` (the scanner loop).

---

# When something breaks (it will, that's normal)

- **"deals don't show up"** → did you run `npm run seed`? The profit math needs the
  sample price history. Also check your eBay keys are pasted with no extra spaces.
- **"evolution console says error"** → that means it correctly refused a change that
  wasn't allowed. Try a config-y instruction like "use dark mode" or "alert above
  60% ROI."
- **"no emails/texts"** → you haven't added the Resend/Twilio keys yet. That's fine,
  the rest still works.
- **anything else** → copy the red error text, paste it back to me, I'll tell you the
  fix.

# What this app will and won't do (so you're not surprised)

- ✅ Real eBay search, real profit projections, real auction settle-forecasts, real
  email + SMS alerts (after you add those keys), real auto-scanning.
- ✅ "Evolution" changes the app's behavior/look live from plain English — safely,
  by editing settings, not by running code it wrote.
- ❌ It will NOT rewrite its own running source code on the fly. That's a security
  hole; instead, code-level changes open a pull request for you to approve. Same
  result, won't get you hacked.
