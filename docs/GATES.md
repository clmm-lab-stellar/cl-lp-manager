<!-- Copied from the Stellar Institutional Kit programme docs (docs/GATES.md) on 2026-11-28, keeping the gates that apply here, plus this project's gates from MILESTONES.md, so this repo stands alone. ENGINEERING.md adds stricter rules; where they differ, the stricter rule wins. Only the user edits this file. -->
# Gates

A gate blocks a claim or an action until its condition is met. Agents never work around a gate. If a task needs a closed gate, stop, write `BLOCKED(<gate>)` in `TASKS.md`, and tell the user.

| Gate | Blocks | Opens when |
|---|---|---|
| **READ-ONLY** | Any mainnet write: signing, submitting, or simulating for submission; placing or cancelling offers; any RPC method outside the read-only allowlist (today `READ_ONLY_RPC` in lending-risk-lab's `src/http.ts`, moved to `@sik/net` at M6) | Never, for this project. It reads mainnet and never writes to it |
| **G-VALUE** | Any mainnet deployment holding user value, any mainnet write. Here: the CL vault, demo pool and demo oracle stay testnet-only, unaudited and demo-only, with TESTNET ONLY on every surface | The code is audited (a scope document exists), value is capped, and the user has approved in writing. Agents never sign or send mainnet transactions |
| **G-NUMBERS** | Showing a number that did not come from a recorded capture with provenance; showing an estimate as a measurement; showing Unknown as "No" or "safe"; calling cost to move "the cost to attack" | Never. Estimates are `[E]` with their method. Cost to move is "an estimate of moving every modelled venue", never a floor on manipulating an oracle |
| **G-PAID-API** | Paying for, or working around payment for, any data source (Stellar Expert is x402-paid since 2026-11-08) | The user approves the spend in writing. Default: replace the source (M7 event index) |
| **G-LICENCE** | Copying third-party code | The licence is permissive (MIT, Apache-2.0, BSD) and attribution is added to `NOTICE`. No code is copied from DefiLlama, Damper, Keel, Peridot or YARV; ideas are cited. Upstream code is read through `gh api …/contents` at a recorded commit, never cloned or run. go-stellar-sdk ports stay attributed |
| **G-NOVELTY** | Calling something "first", "novel", "only" or "nobody has built" | Never in practice. Damper, Keel, Stenion, StellarIndex and Risk DAO's SmartLTV are prior art (`research_notes/`, PRIOR-ART at M5) |
| **G-OUTREACH** | Contacting anyone: issues, comments, emails, Discord, PRs to others' repos (DefiLlama, Blend docs), grant forms, posts | The user does outreach. Agents draft text in `drafts/`, marked DRAFT, NOT SENT, and never post it |
| **G-LEGAL** | Selling risk ratings, alerts or recommendations to third parties; hosting a service that others rely on for lending decisions; custody of anything | Counsel review. This repo gives no legal or investment advice. Default: open-source, read-only, self-run reports |
| **G-SECRETS** | Handling keys | No private keys or API tokens in the repo, in fixtures or in logs. Testnet throwaway keys are made at runtime and never written |

## Current gate status (2026-11-28)

- READ-ONLY: **always on.**
- G-VALUE: **closed.**
- G-NUMBERS: **always on.**
- G-PAID-API: **closed** (no spend approved).
- G-LEGAL: **closed** for selling ratings and hosted services; **open** for open-source, self-run tooling.
- G-NOVELTY, G-OUTREACH, G-SECRETS, G-LICENCE: **always on.**
