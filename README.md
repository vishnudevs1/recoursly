# Recoursly — Agent Cover

**Does your bank cover you when your AI agent messes up?**

AI shopping agents now buy things for people. When an agent orders the wrong item, overpays, buys twice or gets scammed, it is often unclear who pays. Recoursly reads the published terms of banks, cards and wallets and shows, in plain English, how each one treats agent purchases.

> Recoursly gives general information, not legal or financial advice, and does not sell insurance.

## What works today (Phases 1 and 2)

| Page | What it does |
| --- | --- |
| `/` | Home page with bank search and the best and worst graded institutions |
| `/scorecard` | Searchable, sortable table of every institution with its A to F grade |
| `/bank/chase` (any bank) | Coverage breakdown, exact quotes, source link, "last verified" date and a "Report an error" form |
| `/check` | "Check my coverage": three questions (which bank, what went wrong, when and how much) |
| `/check/result` | The answer: Likely covered, Partially covered, Unlikely or Unclear, the reason, and the dispute deadline counted from the purchase date |
| `/admin` | Private editor where you paste quotes and a source link, then mark a policy verified |
| `/admin/submissions` | Error reports sent in by visitors |

Coming in later phases: the dispute letter pack (Phase 3, `/dispute/new` is a "coming next" page until then), evidence timestamps on Base Sepolia (Phase 4) and a paid API for agents (Phase 5).

### The "never invent a policy" rule

The database starts with 20 well-known banks and cards, and **every one is unverified**. An unverified institution shows a "Not yet verified" badge, no grade, and "Unclear" for every answer. A grade only appears after you, the admin, paste the real wording and a source link and tick "Mark as verified". The database itself refuses to mark a policy verified without a source link, a date and at least one quote.

## Setup, step by step

You need: [Node.js](https://nodejs.org) 20.9 or newer, a free [Supabase](https://supabase.com) account, and (optional) a free [Google Gemini API key](https://aistudio.google.com/apikey).

### 1. Get the code

```bash
git clone https://github.com/vishnudevs1/recoursly.git
cd recoursly
npm install
```

### 2. Create a Supabase project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and click **New project**.
2. Pick any name (for example `recoursly`), set a database password and save it somewhere safe, and choose the free plan.
3. Wait a minute or two until the project is ready.

### 3. Create the tables and add the 20 banks

1. In your terminal, inside the `recoursly` folder, copy both setup files to your clipboard with one command.

   Windows (PowerShell):

   ```powershell
   Get-Content supabase\migrations\20261229000000_init.sql, supabase\seed.sql | Set-Clipboard
   ```

   Mac:

   ```bash
   cat supabase/migrations/20261229000000_init.sql supabase/seed.sql | pbcopy
   ```

   The first file creates the tables and security rules. The second adds the 20 unverified banks.

2. In your Supabase project, open **SQL Editor**, click **New query**, paste with `Ctrl+V` and click **Run**. Supabase should answer "Success. No rows returned".

3. Check it worked. Click **New query** again, paste this and run it:

   ```sql
   select
     (select count(*) from public.institutions) as banks,
     (select count(*) from public.policies) as policies,
     (select count(*) from pg_policies where schemaname = 'public') as security_rules,
     has_table_privilege('anon', 'public.institutions', 'select') as visitors_can_read;
   ```

   The answer should be `20, 20, 6, true`.

<details>
<summary>Different numbers, or the site says "No institutions yet"? Start again</summary>

The setup only ran partly (for example, only part of the text was pasted). If you have **not** saved any real policies yet, the simplest fix is to wipe the Recoursly tables and repeat steps 1 to 3. Run this in the SQL Editor first:

```sql
drop table if exists public.rate_limits, public.submissions, public.disputes, public.policies, public.institutions cascade;
drop function if exists public.check_rate_limit(text, integer, integer), public.set_updated_at() cascade;
drop type if exists public.institution_type, public.coverage_level, public.dispute_reason, public.submission_status cascade;
```

**This deletes every Recoursly table and everything in it.** Never run it once you have real policies saved. Your admin login is not affected.

</details>

<details>
<summary>Prefer the command line? (optional)</summary>

```bash
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-ID
npx supabase db push --remote --include-seed
```

`YOUR-PROJECT-ID` is the part of your project URL before `.supabase.co`. The seed file is safe to run more than once.

</details>

### 4. Create your admin login

1. In Supabase, open **Authentication → Users → Add user → Create new user**.
2. Enter your email and a strong password, tick **Auto Confirm User**, and create it.
3. Recommended: open **Authentication → Sign In / Providers** and turn off **Allow new users to sign up**. Nobody else needs an account yet.

### 5. Add your keys

```bash
cp .env.example .env.local
```

Open `.env.local` in your editor and fill it in:

| Variable | Needed? | Where to find it |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase → **Project Settings → Data API** → Project URL (looks like `https://abcd1234.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase → **Project Settings → API Keys** → Publishable key (starts with `sb_publishable_`) |
| `SUPABASE_SECRET_KEY` | Yes | Same page → Secret key (starts with `sb_secret_`). **Keep this private.** |
| `ADMIN_EMAILS` | Yes | The email you used in step 4. Separate several with commas. |
| `LLM_API_KEY` | Optional | A free Gemini key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey). Without it everything still works, there are just no AI summaries. |
| `LLM_PROVIDER` | Optional | `gemini` (default) or `openai` for any OpenAI-compatible service |
| `LLM_MODEL` | Optional | Defaults to `gemini-3.5-flash-lite` |
| `LLM_BASE_URL` | Optional | Only with `LLM_PROVIDER=openai`, for example `https://api.groq.com/openai/v1` |
| `NEXT_PUBLIC_SITE_URL` | Optional | Your live site address, for example `https://recoursly.vercel.app` |

Can't find them? The **Connect** button at the top of your Supabase project shows the URL and publishable key too. If your project only shows `anon` and `service_role` keys, use `anon` as the publishable key and `service_role` as the secret key. They work the same way.

`.env.local` is private. It is listed in `.gitignore`, so it is never uploaded to GitHub.

### 6. Start the site

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If you changed `.env.local` while the site was running, stop it with `Ctrl+C` and start it again.

## Getting the latest version

When a new phase is ready, stop the site with `Ctrl+C`, then run these in the `recoursly` folder:

```bash
git pull --autostash
npm install
npm run dev
```

`npm install` only does something when new building blocks were added, so it is safe to run every time. Phase 2 needs no database step.

## Verifying your first bank

1. Open [http://localhost:3000/admin](http://localhost:3000/admin) and sign in with the email and password from step 4.
2. Click an institution.
3. Read that institution's real published terms. For each question choose Covered, Partly covered, Not covered or Unclear. If the terms don't say, leave it on Unclear.
4. Paste the exact wording into the quote boxes, add the document's title and its link.
5. Tick **Mark as verified**, set the date you checked the terms, and click **Save policy**.

The public pages update straight away. If you added an `LLM_API_KEY`, a plain-English summary is written from your quotes when you save. To hide a policy again, untick **Mark as verified** and save.

The **Public note** box is shown to visitors, so don't put private notes there.

## How the coverage check decides

The answer comes from fixed rules, not from the AI, so the same answers always give the same result. The rules, in order:

1. **Not verified yet → Unclear.** If you haven't verified that bank's terms, the check says so and gives no deadline. It never guesses.
2. **Start from what you verified.** Each problem maps to one of the answers you chose in `/admin`. Wrong item, overpaid and duplicate use "agent mistakes". "I didn't authorize it" uses "unauthorized purchases". Scam merchant and subscription trap use "merchant disputes". Covered → Likely covered, Partly covered → Partially covered, Not covered → Unlikely, Unclear → Unclear. "Something else" is always Unclear.
3. **Deadline missed → Unlikely.** The deadline is the purchase date plus the dispute window you verified, counted in calendar days. With no verified window, the deadline shows as "unclear".
4. **Agent not registered → Unlikely.** Only when the verified terms require registration. The visitor is asked "Was this agent registered?" and "No" turns a Likely or Partially covered answer into Unlikely.

Nothing a visitor types is saved. Their answers travel in the page address, which is how "Edit answers" and "Start a dispute pack" keep them.

These rules have automated tests in [`src/lib/coverage-check.test.ts`](src/lib/coverage-check.test.ts). Run them with `npm test`.

## Deploying to Vercel (free)

1. Go to [vercel.com/new](https://vercel.com/new) and sign in with GitHub.
2. Import the `recoursly` repository. Vercel detects Next.js automatically, so leave the build settings alone.
3. Open **Environment Variables** and add the same names and values as in your `.env.local` (at least the four marked "Yes" above).
4. Click **Deploy**. After a minute or two you get a link like `https://recoursly.vercel.app`.
5. Optional: add `NEXT_PUBLIC_SITE_URL` with that link and redeploy, so shared links show the right address.

Every push to the `main` branch on GitHub redeploys the site automatically.

## Changing how things work

| I want to change... | Edit this file |
| --- | --- |
| How grades are calculated (weights, grade cut-offs) | [`src/config/scoring.ts`](src/config/scoring.ts) |
| The mistake types shown on each bank page and in the check | [`src/config/scenarios.ts`](src/config/scenarios.ts) |
| The check's currencies, the "deadline is close" warning and the AI limits | [`src/config/coverage-check.ts`](src/config/coverage-check.ts) |
| The rules behind Likely / Partially / Unlikely / Unclear | [`src/lib/coverage-check.ts`](src/lib/coverage-check.ts) |
| How the AI writes summaries | [`src/prompts/summary.ts`](src/prompts/summary.ts) |
| How the AI explains a coverage check | [`src/prompts/coverage-check.ts`](src/prompts/coverage-check.ts) |
| Which logos ship with the site | [`src/config/logos.ts`](src/config/logos.ts) and `public/logos/` |
| The disclaimer text | [`src/components/disclaimer.tsx`](src/components/disclaimer.tsx) |
| The list of starter banks | [`supabase/seed.sql`](supabase/seed.sql) |

Scores are worked out when a page is shown, not stored, so a change to `scoring.ts` applies to every bank at once.

### How the AI is kept honest

- The AI only ever receives the institution's name, the source title and the quotes you pasted. It is told to use nothing else and to say "unclear, check with your bank" when the quotes don't answer something.
- Summaries are only written for verified policies. If you change the quotes, the summary is rewritten. If you unverify a policy, its summary is removed.
- Summaries are written once when you save, not on every page view, so a free-tier key is not used up by visitors. There is also a limit of 30 summaries an hour.
- On a coverage check, the AI only adds a short explanation of the quotes under the answer. It does not decide the answer, and it is never sent the visitor's amount or purchase date. The explanation is written once per bank and problem and then reused, with limits of 20 an hour per visitor and 60 new ones an hour for the whole site. If the AI is unavailable, the result page simply shows without it.

If summaries fail with a "model not found" message, set `LLM_MODEL` to a current model name from [Google's model list](https://ai.google.dev/gemini-api/docs/models).

### Logos

The 20 starter institutions have a small logo in `public/logos/`, named after the institution's link name (for example `chase.png`). They were taken from each company's own website and are used only to show which company is which. Names and logos belong to their owners, and the footer says Recoursly is not affiliated with them.

To use a different logo, paste an image link into **Logo image link** in `/admin`. To add a logo for a new institution, save a square PNG as `public/logos/<link-name>.png` and add that name to [`src/config/logos.ts`](src/config/logos.ts). Institutions without a logo show their initials.

## Good to know

- **Edits made directly in Supabase** (in the Table Editor) can take about a minute to show on the site. Edits made in `/admin` show immediately.
- **"Connect your database" message?** The site can't find your Supabase keys, or `.env.local` still has the sample values. Fill them in and restart `npm run dev`.
- **"Something went wrong" page, or a Vercel build that fails with `could not read the "institutions" table`?** The keys are set but the database isn't ready. Check the Supabase URL, and make sure you ran step 3.
- **"No institutions yet" even though you ran step 3?** Run the check query from step 3. If it doesn't answer `20, 20, 6, true`, follow the "Start again" note under it.
- **Can't sign in to `/admin`?** The email must match `ADMIN_EMAILS` exactly, and the user must exist in Supabase → Authentication → Users.
- **Free Supabase projects can pause** after about a week with no activity. If the site stops loading data, open your Supabase dashboard and restore the project.
- **Deadlines on the coverage check** are counted in whole days using world time (UTC), so close to midnight "days left" can be one day off from your local calendar.
- **Report an error** is limited to 5 reports an hour per visitor. Reports land in `/admin/submissions` and never change a policy on their own.

## Project layout

```
src/
  app/            Pages: home, scorecard, bank/[slug], check, check/result, admin
  components/     Reusable pieces of the pages (ui/ holds shadcn/ui parts)
  config/         Settings you can tune: scoring, scenarios, coverage check, logos
  prompts/        One system prompt file per AI task
  lib/
    scoring.ts    Turns a policy into a 0-100 score and a grade
    coverage-check.ts  The coverage check's rules and deadline maths
    llm/          Small provider-agnostic AI wrapper (Gemini by default)
    supabase/     Database clients (public, signed-in, admin)
    data/         Cached database reads for the public pages
public/
  logos/          Logos of the 20 starter institutions
supabase/
  migrations/     The database tables and security rules
  seed.sql        The 20 starter institutions (all unverified)
```

### Database tables

| Table | What it holds |
| --- | --- |
| `institutions` | Name, type, country, website, logo |
| `policies` | One per institution: coverage answers, dispute window, quotes, source link, verified flag, last verified date, AI summary |
| `disputes` | A user's purchase problem and dispute pack (used in later phases) |
| `submissions` | "Report an error" messages from visitors |
| `rate_limits` | Counters that stop forms and AI calls being spammed |

Security rules in the database: anyone can read institutions; policies can only be read once verified; people can only see their own disputes; submissions and rate limits can only be touched by the server.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Run the site on your computer |
| `npm run build` | Build the production version (what Vercel runs) |
| `npm test` | Run the automated tests |
| `npm run lint` | Check code style |
| `npm run typecheck` | Check for type mistakes |

<details>
<summary>For developers: run Supabase locally with Docker (optional)</summary>

```bash
npx supabase start      # starts a local Supabase and prints its URL and keys
npx supabase db reset   # recreates the tables and reloads the seed data
```

Put the printed URL and keys in `.env.local`. After changing the database schema, refresh the TypeScript types with `npx supabase gen types typescript --local > src/lib/database.types.ts`.

</details>

## Tech

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · shadcn/ui · Supabase (Postgres + Auth) · Google Gemini through a provider-agnostic wrapper · Vercel
