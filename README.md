# Somssi (솜씨)

**The studio manager for one-person ateliers.** A buyer's enquiry — in whatever language it arrives — is read into a brief, priced from the studio's own cost ledger, and answered with a proposal in the buyer's language. Built with **AWS Amplify Gen 3**.

> 솜씨 means *the skill in your hands*. The app is for the studio where those hands are the whole company.

![The studio](docs/screenshots/studio.png)

---

## The problem this is built around

A one-person craft studio spends its evenings answering galleries in English, Japanese, Arabic and Korean, and prices each answer from memory. Three things follow, every time:

1. **The price is guessed.** Materials went up, the freight quote changed, the gallery now wants thirty per cent — and the quote is written at 1 a.m. from a feeling.
2. **The hours are not counted.** A folding screen is 80–250 hours of one pair of hands. A price that looks generous to a buyer can pay the maker ₩20,000 an hour.
3. **The letter is a second job.** The buyer writes in Arabic; the maker writes back in careful English, and something of the work — where the shell came from, which mint struck the silver — is lost in the translation.

Most tools solve the last one (a translation box) or the middle one (an invoice). Somssi is built on a rule that keeps the first two honest:

> **The model writes the letter. The ledger writes the number.**

## What the app does

| Step | What happens | Where it lives |
|---|---|---|
| **1. Read** | Paste an email, a WhatsApp thread, a DM. Somssi pulls out the piece, dimensions, quantity, deadline, budget, destination and language, with a confidence score. Editable field by field. | `src/lib/extract.ts`, `src/app/api/read-inquiry/route.ts` |
| **2. Price** | The piece's *making recipe* — materials with their origin and cost, hours per craft step with a skill factor — is combined with the studio's bench rate, overhead, contingency, freight and the gallery cut. A **floor** is computed from the same numbers. | `src/lib/pricing.ts` |
| **3. Guard** | Below the floor the quote cannot be issued. Above it, the app still says what the order pays per hour, whether the calendar can hold the work, and which materials have no cost. | `src/lib/pricing.ts` → `checks` |
| **4. Write** | A proposal in English, Korean, Japanese, Chinese or Arabic. Every figure in it comes from the ledger; the model is only allowed to change the voice. | `src/lib/letters.ts`, `src/app/api/write-letter/route.ts` |
| **5. Share** | Approving freezes an immutable snapshot the buyer can open without an account, and opens the order: bench steps, deposit, export documents. | `src/lib/store.tsx`, `public.shares`, `/offer/[id]` |

The screen that carries the point:

![The floor guardrail](docs/screenshots/floor-guardrail.png)

*Three screens, negotiated down to ₩20,000,000. Cost ₩23,520,000. The app refuses, and says what the hours would actually earn: ₩34,250 — against a ₩60,000 bench rate.*

### Catalogue and provenance

Each piece carries its recipe and its provenance. The public page is what a collector sees — and the same fields that justify the price.

![Public piece page](docs/screenshots/public-piece.png)

## Run it locally (no AWS account needed)

Requires **Node.js 22.12 or later**.

```bash
npm install
npm run dev          # http://localhost:3000
```

The app starts in **demo mode**: a sample studio (three pieces, four enquiries, one order) is written to this browser's `localStorage`. No account, no backend, no network calls. Bedrock is not connected, so the "Read offline" path and the template letters are used; the buttons still work and the reading is honest about which path produced it.

```bash
npm test             # 17 tests: the pricing engine and the enquiry parser
npm run build        # production build (what `deploy` runs, via the adapter)
```

## Deploy to AWS Amplify Gen 3

Amplify Gen 3 deploys the site and its backend (managed Postgres, sign-in, a PostgREST-compatible Data API with row level security) from one CLI. The repository is already shaped for it: `amplify.jsonc`, `migrations/`, and a Next.js app the adapter supports.

```bash
# one-time
aws --version                       # needs the latest AWS CLI v2 (`aws amplifygen3` lives in it)
aws login                           # or: aws sso login
aws amplifygen3 app list            # checks the credentials

# from this folder
aws amplifygen3 create --name somssi-studio    # reads amplify.jsonc, creates the app
aws amplifygen3 deploy                          # preview environment; applies migrations/
```

`deploy` prints a `Visit:` URL — that is the live app. Production is the same command with `-e production`, once you have checked preview.

**AI (optional but intended).** The two model routes read Bedrock through the platform's integration, so no key is ever in the browser:

```bash
aws amplifygen3 integration connect bedrock --name somssi-ai --app somssi-studio --env preview --env production
# then set a model id if the integration is not pinned with --arn:
aws amplifygen3 var set AI_MODEL_ID us.amazon.nova-lite-v1:0 -e preview -e production
```

Without it, the app returns `503 ai_not_configured` from `/api/*` and falls back to the offline parser and the template letters — by design, the studio keeps working.

**Local backend (needs Docker).** To develop against real Postgres and real sign-in before deploying:

```bash
aws amplifygen3 local init --type fullstack
aws amplifygen3 local run        # starts the stack, applies migrations/, starts `next dev`
```

Then sign up, and press *Restore the sample studio* (Settings) or open the app for the first time: the sample book is inserted for the signed-in user, with fresh ids.

## How it is put together

```
amplify.jsonc                  app + backend settings (Gen 3)
migrations/                    the schema: grants, RLS and policies with every table
src/app/                       Next.js App Router
  page.tsx                     the studio: pipeline, ledger, what needs the maker
  inbox/                       enquiries in five languages
  inquiry/[id]/                read → brief → quote → letter → approve
  orders/, orders/[id]/        bench list and export documents
  catalog/, p/[slug]/          the pieces, and the public provenance page
  offer/[id]/                  the buyer's immutable proposal
  settings/                    the cost model
  api/read-inquiry/            Bedrock: message → brief (JSON only)
  api/write-letter/            Bedrock: draft → letter in the buyer's register
src/lib/
  pricing.ts                   the ledger. no imports, no model, unit-tested
  extract.ts                   the offline reader (fallback), unit-tested
  letters.ts                   five-language proposals from structured facts
  repo.ts                      one interface, two stores: localStorage | Amplify Data API
  store.tsx                    the studio's state and its rules
```

**One interface, two stores.** Every screen talks to `Repo` (`src/lib/repo.ts`). `LocalRepo` is the demo; `CloudRepo` is the Amplify Data API through `@aws-amplifygen3/backend-client-js`, with `createClient(url, publishableKey)` and row mapping in the same file. When `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` are present at build time (Amplify injects both), the app is a real multi-user studio; otherwise it is the demo. The UI does not know which.

**The model cannot move a number.** `pricing.ts` is plain arithmetic over the studio's settings, and it runs on the client before anything is written. The letter is composed from the quote object; the Bedrock rewrite route is handed that finished draft and told to keep every figure. The share the buyer opens is a snapshot of the approved quote, not a live join — a later change to the cost model cannot move a price the buyer has already seen.

**Row level security, not application filtering.** Every table has `owner_id text not null default auth.uid()`, RLS enabled in the same migration, and four policies. Two deliberate openings: published pieces are readable by `anon` (the catalogue), and a `shares` row is readable by anyone holding its UUID (the proposal). The publishable key grants `anon` and the signed-in user's role only.

## Privacy and the line this app keeps

- Nothing is sent to a buyer. Approving issues the quote to the maker, freezes a page, and opens the order.
- The letter is editable and the edited version is what is shared — but the app marks it when the price has moved underneath it (`letterStale`).
- Demo data never leaves the browser. In cloud mode the data is the studio's own Postgres, scoped by RLS.
- The sample studio's buyers, dates, costs and rates are **invented**. The two piece names and the studio belong to the maker this was built for; the numbers are not her books.

## What is not built yet

- Sending the letter by email (deliberately: it is the maker's voice, and it leaves the app through her own mail).
- A share link that expires or can be revoked (the snapshot is immutable; a `revoked_at` column is the next step).
- Payment for the deposit, and freight booking.
- The model is not connected in the demo build, so judges see the offline reader and the template letters unless the Bedrock integration is connected.

## Running cost

The app is built to sit inside Amplify Gen 3's free allowances for a single studio: a static/SSR site, one small Postgres database, and sign-in for a handful of users. The only metered cost that scales with use is Bedrock: roughly 1,500 input and 400 output tokens per enquiry read, and about 1,200 tokens per letter rewrite. At the small-model prices current when this was written, a busy month of 40 enquiries is cents, not dollars. See `docs/article.md` for the full estimate and how to check it on the AWS Pricing Calculator.

## Hackathon

Built for **AWS Amplify Your Ideas** (Dec 7 2026 – Jan 15 2027), category **#commercial-potential**. See `SUBMISSION.md` for the requirement checklist, `docs/agent-toolkit.md` for the Amplify skill proof, `docs/demo-script.md` for the three-minute video, and `docs/article.md` for the Builder Center article.

## License

MIT — see `LICENSE`.
