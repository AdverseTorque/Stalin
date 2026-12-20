# DEPLOY_GUIDE — step-by-step, for a total beginner

This guide assumes you've never used GitHub or Vercel before. Follow each
numbered step in order. Sections for later phases (database, API keys,
Telegram) are added as we reach those phases — don't worry about them yet.

---

## Phase 1 — GitHub repo + first Vercel deploy

### Step 1: Create the GitHub repository

1. Go to https://github.com/new (log in with your existing GitHub account first if needed).
2. **Repository name:** `sitrep` (or any name you like — doesn't have to match).
3. **Visibility:** choose **Public** (we confirmed this earlier — it gives us unlimited free GitHub Actions minutes for the data-ingestion jobs we'll add in Phase 3).
4. **Important:** do **NOT** check "Add a README", "Add .gitignore", or "Choose a license". Leave the repo completely empty — we already have those files locally and an empty repo avoids a merge conflict on the first push.
5. Click **Create repository**.
6. On the page that appears, copy the URL shown under "…or push an existing repository from the command line" — it looks like `https://github.com/<your-username>/sitrep.git`. Send me that URL (or just tell me your GitHub username + the repo name) and I'll wire it up and push.

### Step 2: First push (I'll run this once you give me the repo URL)

I'll run `git remote add origin <url>` and `git push -u origin main`. The
**first** push will likely pop up a browser window asking you to log into
GitHub — that's Windows' built-in Git Credential Manager, it's expected and
safe. Just log in there once; it'll be remembered after that.

### Step 3: Connect Vercel

1. Go to https://vercel.com/signup and sign up using **"Continue with GitHub"** (simplest — it reuses your GitHub login, no new password to manage).
2. Authorize Vercel to access your GitHub account when prompted.
3. On the Vercel dashboard, click **Add New… → Project**.
4. Find and select the `sitrep` repository, click **Import**.
5. Vercel will auto-detect it's a Next.js project — leave all build settings on their defaults.
6. Click **Deploy**. Wait ~1–2 minutes.
7. You'll get a live URL like `sitrep-<something>.vercel.app`. Open it — you should see a dark "SITREP / SYSTEM ONLINE" placeholder page. That confirms the whole pipeline (GitHub → Vercel → live site) works.

### Step 4: Redeploying later

From Phase 2 onward, redeploying is automatic: every time I push a commit to
the `main` branch on GitHub, Vercel rebuilds and redeploys within ~1–2
minutes automatically. You don't need to do anything manually for routine
updates.

---

## Phase 3 — database + data sources

1. Created a free Neon Postgres project at console.neon.tech, copied its connection string into `DATABASE_URL` in `.env.local` (never committed, never pasted into chat).
2. Same connection string added as an environment variable in Vercel (**Settings → Environment Variables**) and as a GitHub Actions secret (**repo Settings → Secrets and variables → Actions**) — Vercel needs it to *serve* live data, GitHub Actions needs it to *write* ingested data on its schedule.
3. (Optional) free API keys for Guardian/GNews/NewsData.io, added the same way.

## Phase 5 — continent agents + MCP endpoint

1. Got a free `GROQ_API_KEY` from console.groq.com, added it to `.env.local`.
2. Add the same key as a **GitHub Actions secret** (repo **Settings → Secrets and variables → Actions → New repository secret**, name `GROQ_API_KEY`) — the agents run on a schedule via GitHub Actions and write their reports to the database.
3. (As of Phase 6, Vercel needs this key too — see below.)

## Phase 6 — Stalin assistant

Stalin answers live in the browser, so unlike the agents, the **Vercel
deployment itself now calls Groq** and needs the key too:

1. Vercel → your project → **Settings → Environment Variables → Add**.
2. Name `GROQ_API_KEY`, value = the same key from `.env.local`, environments: all.
3. **Save**, then **Deployments → latest → ⋯ → Redeploy** (env var changes only apply to new deployments).

Without it, the dashboard still works; Stalin just replies that it isn't configured.

## First run of the scheduled workflows

GitHub doesn't always start a new repository's `schedule:` triggers on its
own. Start each one once by hand:

1. Repo → **Actions** tab → **Ingest** (left sidebar) → **Run workflow** → **Run workflow**.
2. Open the run; a green tick means it worked. Its last step starts **Continent Agents** automatically — check that a Continent Agents run appears right after.
3. After that the hourly schedule takes over: Ingest every hour, Continent Agents after each successful Ingest.

### Exact hourly cadence with cron-job.org

GitHub's own schedule can run late or be skipped. cron-job.org triggers the
Ingest workflow at **:07 every hour**; GitHub's backup schedule (:17) skips
itself whenever an ingest already ran in the last 40 minutes, so there's no
double run. The cron-job.org job (one job — Continent Agents needs none):

- **URL:** `https://api.github.com/repos/AdverseTorque/Stalin/actions/workflows/ingest.yml/dispatches`
- **Schedule:** custom crontab `7 * * * *` (every hour at minute 7).
- **Request method:** POST. **Body:** `{"ref":"main"}`
- **Headers:** `Accept: application/vnd.github+json`, `Authorization: Bearer <fine-grained token with Actions: read and write on this repo>`, `X-GitHub-Api-Version: 2022-11-28`
- A successful trigger returns HTTP **204**.

GitHub also pauses schedules after 60 days with no commits to the repo — if
the feed stops updating, check the Actions tab and re-enable the workflow.

## Phase 8 — Telegram + install as an app

### Telegram, option A: public channels (no account, easiest)

1. Repo → **Settings → Secrets and variables → Actions → New repository secret**.
2. Name `TELEGRAM_PUBLIC_CHANNELS`, value = comma-separated channel usernames (the part after `t.me/`), e.g. `channel_one,channel_two`.
3. Run **Ingest** once from the Actions tab to check it.

### Telegram, option B: the channels you're subscribed to

The session string this creates is **full access to your Telegram
account**. It is printed only in your own terminal and saved nowhere — keep
it that way: never paste it into a chat, a file in this repo, or `.env.local`.

1. Go to my.telegram.org → **API development tools**, create an app, note the **api_id** and **api_hash**.
2. In your own terminal, in the project folder: `npm run telegram:login`. Enter the api_id, api_hash, your phone number, the login code Telegram sends you and (if set) your 2-step password. It lists your broadcast channels, then prints the session string.
3. Add these GitHub Actions secrets (same place as above):
   - `TELEGRAM_API_ID`, `TELEGRAM_API_HASH` — from step 1.
   - `TELEGRAM_SESSION` — copy it from your terminal straight into the secret box.
   - `TELEGRAM_CHANNELS` (optional) — `all`, or comma-separated usernames/ids from the list in step 2.
4. Run **Ingest** once from the Actions tab. The log shows only counts, never channel names.

To revoke access at any time: Telegram → **Settings → Devices** → end the session.

Only broadcast channels are read (never private chats or groups), but
items appear on the public dashboard with the channel's title as their
source — only include channels you're comfortable showing.

### Install SITREP on your phone

- **Android (Chrome):** open the site → ⋮ menu → **Add to Home screen / Install app**.
- **iPhone (Safari):** open the site → Share → **Add to Home Screen**.

It then opens full-screen like an app, with its own icon.

## OSINT access gate, World in Pictures, health check

### 1. Database migration (once, before deploying this version)

From your own terminal in the project folder:

```
npm run db:migrate
```

It adds the `osint_access` table and an `image_url` column to `items`
(additive, nothing is deleted). Do this **before** the new code deploys:
the new code reads `image_url`, and without the column the live site falls
back to sample data.

### 2. Vercel environment variables

Vercel → project → **Settings → Environment Variables**, all environments:

| Name | Value |
|---|---|
| `OSINT_SECRET` | 32+ random characters: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `OSINT_OWNER_EMAIL` | your email (the same one you sign up to Resend with) |
| `RESEND_API_KEY` | from resend.com → API Keys (free plan) |
| `SITE_URL` | optional, e.g. `https://your-site.vercel.app` |

Then **Deployments → latest → ⋯ → Redeploy**.

### 3. How access works

1. A visitor opens **Feed → OSINT**, picks **Request access**, enters name, email and an optional reason.
2. You get an email "OSINT access request from …" with a **Review request** button.
3. On the review page press **Approve and get a code**. The code (like `K7QM-2XRP`) is shown once; **Email it to them** opens your mail app with a ready message.
4. They pick **I have a code** and enter their email + code. They stay unlocked on that device for 30 days.

Identity: the code only works with the email it was issued for, so you
always know who each code belongs to. Open the same review link later to
**Revoke access** or **Issue a new code**; either one signs that person out
everywhere at once. Five wrong codes lock that email for 30 minutes, and
each network can send at most 3 requests an hour.

### 4. Uptime monitor (optional)

`https://<your-site>/api/health` returns 200 when the database answers and
the last ingest was under 3 hours ago, and 503 otherwise. Add it as a free
monitor on cron-job.org (or UptimeRobot) with email alerts on failure.
