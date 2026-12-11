# Submission checklist — AWS Amplify Your Ideas

Deadline **2027-01-15 23:59 PST = 2027-01-16 16:59 KST**. Category tag: **#commercial-potential**.

| # | Requirement | Status in this repo | What only the maker can do |
|---|---|---|---|
| 1 | **Agent Toolkit**: proof the Amplify skill was installed and used | Skill installed here (`aws agent-toolkit add-skill --skill-name aws-amplify` → v3). Recorded in `docs/agent-toolkit-evidence.txt`; the build decisions it drove are in `docs/agent-toolkit.md`. | Screenshot the command on the machine that submits. |
| 2 | **Amplify deployment** on the free tier | Repo is Gen 3-ready: `amplify.jsonc`, `migrations/`, Next 16.5.1 with the adapter as `deploy.build`. Nothing has been deployed yet — no AWS account was created. | `aws login`, `aws amplifygen3 create --name somssi-studio`, `aws amplifygen3 deploy`. |
| 3 | **Live app** at a public URL during judging | Not deployed. | Run `deploy`, keep the `Visit:` URL working through 2027-02-22. |
| 4 | **GitHub repo** with code and README | Local git history, MIT `LICENSE`, full `README.md`. **Not pushed** — publishing is the maker's decision. | Create the repo and push (commands in the report). |
| 5 | **Demo video** under 3 minutes | Script and description in `docs/demo-script.md`, with the two hard rules (say the competition name; description starts with `#AWSAmplifyCompetition`). | Record on the deployed URL and upload. |
| 6 | **Article** 500+ words | `docs/article.md` — overview, problem, aha, tip, learnings, running cost. Placeholders only for the live URL/date. | Fill the two bracketed items after deploy, publish in Builder Center. |
| 7 | **Category tag** | #commercial-potential | Select it on the project in Builder Center. |
| 8 | **Original work**, not published before | New app; no prior publication. The brand and piece names belong to the maker, the app does not exist elsewhere. | — |

## Cost expectations

- Amplify Gen 3 Basic plan allowances cover a single-studio app (site, small database, sign-in).
- Bedrock: about 1,900 tokens per enquiry read and 1,650 per letter rewrite. Cents per month at demo volume.
- No always-on compute, no NAT gateway, no ECS.

## Before the first deploy

- [ ] `npm install && npm run build && npm test` all pass.
- [ ] `aws amplifygen3 app get --app somssi-studio` shows no unrelated app with that name (deploy would replace its site and run migrations on its database).
- [ ] `next` is 16.5.1 (inside the adapter's supported range `>=15.5.15 <16 || >=16.2.0`).
- [ ] `.gitignore` covers `.secrets/`, `.amplify/`, `amplify.local.json`, `.env*`.
- [ ] Bedrock integration connected, `AI_MODEL_ID` set, and the model called once from the Bedrock console so the account can invoke it.

## After deploying

- [ ] Open the `Visit:` URL signed out: the catalogue page (`/p/the-primal-axis`) must render for a stranger, and the studio must ask for sign-in.
- [ ] Sign up, restore the sample studio, build a quote, approve it, open the buyer page in a private window (it must render with no account).
- [ ] Confirm a price under the floor cannot be approved.
- [ ] Keep the deployment alive through judging (the app pauses when unused on the free plan — open it weekly, or use `aws amplifygen3 backend resume`).
