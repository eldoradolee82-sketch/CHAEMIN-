# Agent Toolkit proof — the Amplify skill

The hackathon asks for proof that the **Amplify skill was installed in the AWS Agent Toolkit** and used to build the app. This folder is that record.

## What was run

```bash
# AWS CLI v2, latest (aws amplifygen3 lives inside it)
aws --version

# the skill the Agent Toolkit installs
aws agent-toolkit add-skill --skill-name aws-amplify
# → Installed aws-amplify (v3) to Claude Code — ~/.claude/skills.
```

Recorded output and the installed files: [`agent-toolkit-evidence.txt`](agent-toolkit-evidence.txt).

## What the skill changed in the build

The skill's guidance is why this repository is **Gen 3**, not Gen 2:

- It says AWS recommends Amplify Gen 3 for every web app, and that Gen 3 is identified by `amplify.jsonc` and the `aws amplifygen3` CLI. There is no `amplify/backend.ts` here.
- `deploy.build` is the Next.js adapter (`npx @aws-amplifygen3/adapter-nextjs`), `deploy.output_directory` is `.amplify`, and `next` is 16.5.1 — inside the adapter's supported range.
- The schema is `migrations/*.sql`, not a TypeScript schema: tables in `public`, grants + `enable row level security` + policies in the same file, `(select auth.uid())` rather than a custom identity function, and an owner column that is `text` with `default auth.uid()`.
- The browser client is `createClient(url, publishableKey)` from `@aws-amplifygen3/backend-client-js`, with both values inlined at build through `next.config.ts` `env` — the exact Vite/Next recipe in the skill's "A page with sign-in" reference. The publishable key only grants `anon` / the signed-in user's role, so RLS still decides every row.
- Bedrock is reached through `aws amplifygen3 integration connect bedrock` and the Vercel AI SDK (`ai` 7, `@ai-sdk/amazon-bedrock`), because Gen 3 has no function runtime — the skill's "What is available" table names AI text as `bedrock` integration + `streamText`, and serverless functions as not available. That is why the model calls sit in Next.js route handlers (`src/app/api/*`) rather than a Lambda.

## How to capture the same proof for the submission

On the machine that submits:

1. `aws agent-toolkit add-skill --skill-name aws-amplify` — screenshot the terminal output.
2. `ls ~/.claude/skills/aws-amplify` (or `~/.kiro/skills/aws-amplify`) — screenshot showing `SKILL.md` and `references/`.
3. Keep this folder in the repo (`docs/agent-toolkit.md` + `docs/agent-toolkit-evidence.txt`).
4. Optional but strong: a screenshot of the agent session where the skill's Gen 3 steps are followed, next to the deployed `Visit:` URL.

The skill itself is not committed here: it is AWS's, downloaded per machine by the toolkit.
