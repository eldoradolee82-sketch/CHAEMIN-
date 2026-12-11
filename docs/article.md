# Somssi: the model writes the letter, the ledger writes the number

*Draft for the Builder Center article. Replace the bracketed items after deploying (live URL, deploy date, screenshot), then publish. Word count below is over 500 without them.*

I make nacre folding screens. One pair of hands, about eighty hours a screen, buyers who write to me in Korean, English, Japanese, Arabic and Chinese. I am also the whole company: the workshop, the sales department, the shipping clerk, and the person who answers email at one in the morning.

That last person is the one this app is for.

## The problem

A one-person studio quotes from memory. Mine went up: a 1960s Korean silver coin, a sheet of Geoje nacre, four months of copper prices, a freight quote that changed twice. My head kept using last year's numbers.

Worse, I never counted my hours. A screen that costs three and a half million won in materials and eighty hours of my time can be quoted at a price that looks generous and pays me eighteen thousand won an hour. I would find out at the end, when the crate was gone and the money was spent.

And the letter was a second job. A curator in Dubai writes a warm, formal note; I answer in careful English, and something disappears — the mint the silver came from, the reason the peninsula sits at the centre of the piece. The work is the story, and my translation flattened it.

## What I built

Somssi — 솜씨, "the skill in your hands" — is the studio manager for a studio like mine. It reads a buyer's message into a brief (piece, size, quantity, date, budget, destination, language, with an honest confidence score), prices the work from the piece's *making recipe*, and writes the proposal in the buyer's own language.

The making recipe is the heart of it. Every piece carries its materials — with origin and unit cost — and its craft steps, each with hours and a skill factor, because inlay takes longer than joinery and my own finishing pass is not a studio hand's hour. From that, plus my bench rate, overhead, contingency, freight and the gallery's cut, the app computes a cost, a **floor**, and a recommendation. The floor is not a suggestion. Below it, the quote cannot be issued, and the screen turns red and tells me what the order would actually pay per hour.

The app is built on AWS Amplify **Gen 3**. One CLI deploys the site and its backend: a managed Postgres database, sign-in, and a PostgREST-compatible Data API behind row-level security. The schema lives in `migrations/`, and every table gets its grant, its `enable row level security`, and its policies in the same file — including two deliberate openings: a published piece is readable by anyone (it is my catalogue), and a proposal snapshot is readable by whoever holds its unguessable id (it is the buyer's link). Everything else is scoped to `auth.uid()`.

## The aha moment

I had built the guardrail as a warning. Then I demoed it to myself with a real enquiry: a church wanted two table screens, budget twenty million won — a generous number, the kind you say yes to. I typed it into the price field. The quote went red.

Twenty million won was below the floor of the two pieces, and the app put a second number on screen: **this order pays you ₩34,250 an hour** after the gallery's cut and the direct costs, against a ₩60,000 bench rate. I had quoted that exact shape of job before, at that exact shape of price, and felt good about it.

That is the moment the app stopped being an invoice tool and became the thing I needed. The number a buyer sees, and the number my hours actually earn, are two different numbers — and no quoting template I had ever used showed me both.

The second aha was smaller but changed the architecture. My first version let the model write the whole proposal, numbers included. In testing it rounded a price, then invented a deposit percentage that was close to mine. Now the pricing engine is plain arithmetic in one file with no imports and its own tests, and the model receives a finished draft and is told to keep every figure. The evaluate step is not a rubric in a prompt; it is that the letter is composed from the quote object, and the buyer's page is a snapshot of the approved quote rather than a live join. A price cannot move under a buyer who has already read it.

## The tip that helped most

The **AWS Agent Toolkit's Amplify skill** (`aws agent-toolkit add-skill --skill-name aws-amplify`). I had started on Gen 2, because that is what most tutorials still describe. The skill told me, in its first lines, that AWS now recommends Gen 3, that Gen 3 is identified by `amplify.jsonc` and `aws amplifygen3`, and — crucially — that Gen 3 has **no serverless function runtime**. That single fact moved my Bedrock calls from a Lambda I would have had to wire by hand into two Next.js route handlers using the platform's `bedrock` integration, with no key anywhere in the browser. The skill's "a page with sign-in" reference also gave me the exact `createClient(url, publishableKey)` + `next.config.ts` inlining recipe, so row-level security does the real work and the client key is only ever `anon`.

## What I learned, and what I would do differently

I learned that the hardest part of a "business" app is not the CRUD — it is deciding which decisions the software must refuse to make. A quote under the floor, a letter carrying a stale price, an order with no costed materials: the value is in the refusal, and the refusal has to be visible and explained.

I would do three things differently. I would write the making recipe *before* the UI: I built screens first and then discovered that the whole product is a form over a cost model. I would treat the five languages as content design from day one — Arabic needed right-to-left layout and a different register, and my first letters read like translated Korean. And I would connect Bedrock on day one rather than trusting a fallback parser for a week; the fallback is honest and it saved the demo, but the model's reading of an ambiguous email is much better, and I only learned that late.

## What it costs to run

The app is designed to sit inside Amplify Gen 3's free allowances for a single studio: one small site, one small managed Postgres database, and sign-in for a handful of users. The only cost that scales with use is Amazon Bedrock. Reading an enquiry is roughly 1,500 input tokens and 400 output tokens; rewriting a letter is about 1,200 tokens in and 450 out. At small-model prices, a month of forty enquiries and forty letters is a few cents. If I ever needed to serve many studios, the database and the requests would be the line items to watch on the AWS Pricing Calculator — not the model.

Live app: [URL after deploy]
Repo: [GitHub URL]
Built for the AWS Amplify Your Ideas hackathon, category #commercial-potential. [Deployed on [date] with `aws amplifygen3 deploy`.]
