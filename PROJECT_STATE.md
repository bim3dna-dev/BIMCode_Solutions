# BIMCode Solutions — Project State

## 2026-12-04 — Local Vercel function packaging

**PASS for both local artifacts** built from `df9f1e53362756d34193673b072ed874fd7cf395`. In separate processes restricted to their own standalone function directory, the interview and analyze handlers each read the packaged `server/audit/budget-ledger.lua` and sent its verified contents to an intercepted Redis preflight. With the asset withheld, both stopped before preflight. The checks made zero hosted Redis or OpenAI requests. Both generated manifests specify 60 seconds against the 53-second application deadline. Hosted Preview configuration and deadline behavior remain unverified. Provider billing reconciliation awaits the cost export. [Function artifacts and execution evidence](docs/AUDIT_GATEWAY_QUALIFICATION.md#local-vercel-function-packaging)

## 2026-12-04 — M4.3D.2 bounded provider run

**PASS for one live synthetic interview decision.** On `feature/m4-api-budget` at `39fec85e5b2b27251eccdf16aa19af7b76fd7470`, the Windows runner matched the fresh encrypted handoff to the dedicated qualification project and key. One input-token count and one generation returned HTTP 200 with zero retries. The count and generation each reported 507 input tokens. `gpt-6-astra` returned 61 output tokens on the default tier, 568 total tokens and a schema-valid `needs_clarification` decision. Cached input, both cache-write durations and reasoning tokens were zero. The provider confirmed the requested 30-minute cache policy.

**Ledger and cleanup complete.** Scratch UUID `0254652a-dbd9-44ab-8d4d-6b11f631e445` reserved the $0.13 decision allowance and settled one call at 8,120 estimated micro-USD ($0.008120). After the 09:19:08 UTC expiry, the Redis-only reap released the undispatched $0.35 final hold. At **09:19:32 UTC** inspection confirmed one `RELEASED` final, one `SETTLED` decision, zero floating balances and fixed totals of one call, 568 tokens and 8,120 estimated micro-USD. The pool remained paused and incident-free. Cleanup used two Redis requests and zero OpenAI requests. Both runs' owner records and consumed markers were preserved. Provider billing reconciliation is pending. [Observed cleanup](docs/AUDIT_GATEWAY_QUALIFICATION.md#december-4-redis-only-cleanup)

## 2026-12-03 — M4.3D.2 live provider qualification

**BLOCKED at OpenAI authentication.** The one-shot gateway sent **one** `POST /v1/responses/input_tokens`. OpenAI returned HTTP 401 `invalid_api_key` in 935 ms to response headers. The count produced no token total. There were **zero generation requests** and no retry. The one-shot marker is consumed.

The owner explicitly confirmed that **the project `BIMCode-M43D2-Qualification` has an enforced $1 monthly spending limit**. This is owner-confirmed project-level evidence. Separately, the key-details screenshot showed an **individual-key $1 monthly cap**, $0.00 used and All key-level permissions. The Windows runner matched its Project ID and masked key suffix to the handoff. The owner approved that key-level control for the recorded run. The owner's Upstash readings of 240/500,000 commands, 6 KB/250 MB storage and 839 KB/10 GB bandwidth provided headroom.

**Redis qualification.** The first opening inspection rejected Upstash's empty array for zero receipt-state counts. With owner approval, local commit `54d09fb660d8e97ff4495fe05fba71aefe803baa` normalized this one case and preserved strict validation of malformed replies. All 61 ledger/gateway tests and the server type check passed. The corrected CLI inspected the **same** paused UUID `674b024d-ef22-4f05-9c1f-193b784b3f54`, then verified a clean active pool after resume.

**Closure.** The final inspection and sealed read verified an incident-free, paused pool with zero receipts and zero fixed and floating balances. No decision reservation, final hold or settlement was created. The Windows host removed the temporary handoff and preserved the owner records and marker. No hold needs reaping. The application booked zero micro-USD. Provider billing was not independently reconciled. Live count parity, returned model/tier, usage/cache categories, generation latency and schema remain untested. A future attempt requires a usable full credential for the same project and fresh explicit authorization for another count. [Hosted qualification evidence](docs/AUDIT_GATEWAY_QUALIFICATION.md#d2-live-provider-attempt)

**Offline authentication diagnosis.** A synthetic secret survived the documented Windows CLIXML export/import and reached both SDK requests byte-for-byte through the npm CLI. The simulated 401 stopped before admission and generation. The qualification entry point now rejects malformed secret copies and inherited SDK custom headers before consuming its marker. The historical runner cleared the custom-header setting. The original full secret is unavailable, so the cause of its rejection is unresolved. Two targeted gateway tests and four intercepted Windows CLI scenarios passed. The diagnosis sent zero external requests. [Credential-path checks and private retry preparation](docs/AUDIT_GATEWAY_QUALIFICATION.md#d2-offline-authentication-diagnosis)

## 2026-12-03 — M4.3D.2 provider qualification preflight

**BLOCKED before the first hosted request.** The owner authorized up to one authenticated count and one synthetic interview decision with an application estimate of at most $0.13. Preflight started on `feature/m4-api-budget` at `4e919eaa57cabb4e743edcc28d07833e8fc4cf81`. The Windows host had none of the six private qualification settings and no D.2 encrypted handoff. A targeted file search found no matching dashboard evidence, and the runner could not open the account dashboards. The dedicated project/key assignment, enabled $1 monthly project hard limit and current Upstash command and storage headroom remain unverified. Both D.1 evidence files were present.

**Actual activity.** Zero hosted Redis requests, zero provider counts and zero generations. No D.2 scratch UUID, owner record, reservation, final hold or settlement was created. There is no hold expiry or handoff to clean up. Live model/tier, usage, count parity, latency, schema, application cost from usage and provider billing have no observation for this run.

**Offline preparation.** The synthetic CLI request passed a local contract check. A stubbed count of 8,000 produced a 130,000 micro-USD decision reservation and 8,001 was rejected. The separate 350,000 micro-USD final hold grants no dispatch authority. The targeted one-shot test passed with intercepted SDK HTTP and disposable Redis. The full 154-test result below belongs to D.1. [Operator handoff and Redis headroom](docs/AUDIT_GATEWAY_QUALIFICATION.md#d2-windows-handoff-and-preflight)

## 2026-12-03 — M4.3D.1 hosted Upstash qualification

**PASS for both Redis-only drills on the replacement `bimcode-audit-shared` database.** The race admitted one of four contenders and delivered exactly one dispatch grant. The lost-ack drill discarded the successful reservation, dispatch and reconciliation acknowledgments, delivered zero dispatch grants, retained the full outstanding charge and reconciled the synthetic receipt exactly once. Both pools ended paused with one settled receipt each. Hosted execution was confined to the four scratch keys.

| Hosted run | Scratch UUID | HTTP 200 requests | Helper elapsed | Longest REST request |
| --- | --- | ---: | ---: | ---: |
| Last-slot race | `cecf940e-d711-45b0-85ce-c11aac0a5204` | 17 | 2,149 ms | 440 ms |
| Three lost acknowledgments | `25b328b3-fed1-4845-883c-7dced08924c5` | 24 | 2,581 ms | 327 ms |

The hosted interval was 12:54:24–12:54:30 UTC. The 23-operation lost-ack sequence fit its approved limit with one final storage read. Total logical storage was 6,002 bytes including key names. The host preserved both private evidence files and bootstrap witnesses, then removed the temporary encrypted handoff. There were zero OpenAI requests. The funded pool, application Redis keys and website release received no changes from this milestone.

**Offline regression.** All 154 Node tests passed with zero skips, including the expanded operator rehearsal on disposable Redis. The legacy direct path still HMACs normalized contact and workflow under the environment and pilot. Duplicate submissions receive generic unavailability. They retrieve no previous assessment, contact or session. The regression covers replay across UTC midnight and independent submission with a different contact email. Build, routing, server type checking, whitespace and secret-pattern checks passed.

**Remaining gates.** M4.3D.2 requires separate authorization, isolated project credentials and verified provider hard spending controls before its bounded count and generation. Provider billing and count/tier/cache parity, Vercel packaging, full-population latency and recovery of acknowledged grants across failover or restore remain open. The owner supplied plan ceilings. Database-wide remaining quota and free storage were unavailable. [Hosted measurements, ownership and limits](docs/AUDIT_GATEWAY_QUALIFICATION.md#hosted-redis-evidence)

### Earlier blocked preflight

The owner reports that the former `bimcode-audit-preview/dear-drum` database appeared inactive/deleted and identifies `bimcode-audit-shared` (Free tier, AWS `us-east-1`) as its replacement. The designated REST endpoint is `https://adequate-satyr-99171.upstash.io`. Backup restoration and continuity of the former database's contents are unverified. The owner reports that the hosted M4.3 funding ledger has never been activated.

The first December 3 preflight stopped on `feature/m4-api-budget` at `e9777066c6b4000d578a1908b633863c1f07883f`. The host and workspace processes lacked the three private qualification settings. That attempt issued zero hosted commands and allocated no scratch UUIDs. The subsequent owner-provided Windows handoff enabled the two hosted runs recorded above. The December 1 test record remains the original offline baseline.

## 2026-12-01 — M4.3C centralized budget-enforced OpenAI gateway

**Local technical qualification passed** on `feature/m4-api-budget`, based on M4.3B `b2dd9ef5ce1e624ab7af81f356c7ca3152ce61b3`. Interview decisions, held final assessments, legacy direct assessments and the explicitly bounded qualification CLI now use one server-only gateway. It counts the immutable request, reserves shared and environment capacity, requires fresh dispatch authority, sends once and settles the original usage before interpreting Structured Output. A finished interview serves its cached result without another count or generation. The private approved pilot policy and active-final limits were verified locally.

The complete offline suite passed 154 tests with zero skips, including the real disposable Redis ledger, 19 gateway/qualification integration scenarios and three invocation-boundary checks. The installed OpenAI SDK used an intercepted HTTP transport. Coverage includes a full five-generation workflow, concurrent admissions, rollover, lost acknowledgments, a mismatched dispatch quote, worker death, provider timeout, actual usage overrun and cache-write anomalies. Both analytics collector browser suites, the six mocked consultation-handoff browser cases and the integrated privacy regression passed. The production build reproduced the tracked site. Routing passed ten SPA and nine exclusion cases. Server type checking, whitespace and secret-pattern checks passed. Both private local files remain ignored and untracked.

**Funded activation remains closed.** M4.3D is a prepared operator procedure. There is no new hosted Redis, provider, Vercel deployment or billing evidence at this checkpoint. The known prior Production acceptance items, including confirmation of mailbox delivery, retain their recorded status. A valid older Redis snapshot can roll back acknowledged grants. Hosted durability, latency/quota at the approved capacity, model count/tier/cache parity, hard spending controls and fencing of previous funded callers remain release gates. [Gateway and M4.3D runbook](docs/AUDIT_GATEWAY_QUALIFICATION.md)

## 2026-12-01 — M4.3B atomic Redis budget ledger

**M4.3B passed offline qualification on `feature/m4-api-budget` from M4.3A commit `f9de7d51cfbb75e3d39d3314c55ac66865b69b28`.** The server module can reserve the first decision and final assessment together, admit later decisions individually, issue a single dispatch grant and reconcile actual usage against its original price card and UTC periods. Preview and Production have separate sublimits within one funding pool. The fixed seven-day pilot and its private owner policy require explicit initialization and activation. The deployed provider paths still operate under their existing controls.

Local results were 132 passing Node tests with zero skips, including 41 new ledger tests. The Lua ran on a disposable Redis 8.12.0 instance. Twenty competing clients obtained one reservation for the last slot and twenty competing claims obtained one dispatch grant. Tests covered independent Preview clients, every individual limit, lost acknowledgments, Redis out-of-memory refusal, total ledger loss, expiration, calendar rollover, retention and full integer overrun accounting. The retention fixture held 256 settled receipts in 149,679 bytes. Time-boundary cases substituted the clock read only on the disposable instance.

Both existing analytics collector browser suites, all six mocked handoff scenarios and the combined local collector/handoff privacy check passed. The production build reproduced the tracked site. Routing passed ten SPA cases and nine API/analytics exclusions. Type checking, whitespace checks and the secret-pattern scan passed. Git confirmed the local environment and private operator policy files are ignored and untracked.

**Hosted qualification and M4.3C are pending.** No hosted ledger was created or activated. Upstash write authority, failover/restore durability, quota and latency at full receipt population require separate verification. M4.3C also requires count and tier qualification, an owner-controlled bootstrap record, complete gateway coverage including legacy and CLI paths, and a funded-credential cutover. The existing Production acceptance items below retain their prior status. [Ledger schema, example, failure recovery and integration prerequisites](docs/AUDIT_BUDGET_LEDGER.md)

## 2026-12-01 — M4.3A offline accounting foundation

The local `feature/m4-api-budget` branch contains the versioned Astra price card, a full-request counter with an injected transport, usage reconciliation and type declarations for the future ledger. They cover decisions, adaptive finals and legacy assessments including the operator smoke path. The verified Production release is `1a31c1268e29d2ed8da24ae475caf2fa36aa0e7a` with per-IP and session controls and no aggregate budget.

OpenAI's published Standard short-context rates were verified on December 1. Existing requests omit the serving tier and inherit the project's default. The new foundation requires an explicit Standard tier and global endpoint. Counts include instructions, multilingual workflow and answer history, message framing and the Structured Output schema. Cache writes have their own rate. Known usage overruns retain their full estimate and flag a pause. [Provider qualification, examples and M4.3B prerequisites](docs/AUDIT_API_BUDGET_DESIGN.md#m43a-provider-and-accounting-qualification)

Offline validation passed 91 Node tests including 15 accounting tests, all six mocked handoff browser scenarios, the production build and Vercel rewrite checks for ten SPA routes and nine exclusions. The built assets reproduced the release. The secret-pattern scan covered 92 text files and found one existing synthetic URL fixture and zero credentials. Git confirmed `.env.local` is ignored and untracked. The provider checks used mocked transports. Live token-count parity, latency, billed serving tier and project controls remain owner-side qualification items. The final-assessment hold policy and private pilot limits require a decision before M4.3B.

## 2026-11-30 — Production release and M4.3 design inspection

**Independently verified.** Local and remote `main` and `release/m4-website` identify `1a31c1268e29d2ed8da24ae475caf2fa36aa0e7a`, the merge of the Analytics and Consultation Handoff feature commits. Vercel reported a successful Production deployment for that SHA at 19:04:44 UTC. The canonical `/audit` and analytics script returned HTTP 200. The public JavaScript matched an in-memory build of that source byte-for-byte using the public contact endpoint with local env-file loading disabled. The public stylesheet matched the committed asset. [Production deployment record](https://api.github.com/repos/bim3dna-dev/BIMCode_Solutions/deployments/8175515289/statuses)

**Owner-reported.** The combined website is public and functioning. Outstanding acceptance evidence includes analytics ingestion and handoff privacy on the combined Production build, current Production Audit controls and end-to-end behavior, and receipt of an authorized synthetic Formspree inquiry in the destination mailbox. The commercial hosting decision remains open. Earlier milestone and Preview acceptance records below retain their original scope and dates.

**M4.3 is at design review.** The current application has per-IP and per-session protections. A shared OpenAI budget has yet to be implemented. All 76 existing offline tests passed during inspection. The design covers every provider entry point, including direct assessments and the operator smoke script. [Global AI API budget design](docs/AUDIT_API_BUDGET_DESIGN.md)

### Earlier integration checkpoint

**Combined M4.0 Analytics and M4.2 consultation handoff are integrated on `release/m4-website`.** M4.0 has owner-accepted feature Preview evidence. Acceptance of the combined Preview and a commercial hosting decision are pending.

## Metadata

- Last updated 2026-12-01 (Europe/Sarajevo).
- Release base `origin/main` at `fb85e268f92a5aaf63f01d7d0074cea16f933cb6`.
- Release parents are `feature/m4-analytics` at `802d262e818b295b3cee0e1a4d231f40458754e3` and `feature/m4-audit-handoff` at `e7b0a20c77d5e3fd9f6f06cb4e1b2a54d8198ea1`.
- Latest relevant commit / M1 checkpoint: `fe2b496dd89fc0e12579e469debd961e1dd83430` — Milestone M1 complete... . Already existed at session start; `git push origin main` succeeded with `Everything up-to-date` on 2026-09-12. No duplicate commit or history rewrite.
- M0 checkpoint: `4f279634a871ba2cab7dcc282be750e45e645774`, separately committed and pushed.
- M1.1 checkpoint: `22708f8ad3958b5fb9e5e7ede764a066ef494867` — docs: define distribution and workflow video strategy. Committed separately and successfully pushed to `origin/main` on 2026-09-12.
- Completed milestone: M1.2 — Production Workflow Demo. Complete; the owner confirmed manual production review passed. Implementation commit: `4958435ee94592419561f6eb567a9cf687b71249`. The public video URL dependency is resolved.
- The M4.0 acceptance record and the owner's hosting decision appear under [Analytics technical acceptance](#analytics-technical-acceptance).
- M2.3 checkpoint covered the social footer and four-language site.
- The next release step is [authenticated combined Preview acceptance](docs/AUDIT_CONSULTATION.md#combined-release-preview).
- This file is the canonical handoff; do not rely on chat history.

## Combined M4 website release

The release fast-forwarded from `origin/main` to the accepted M4.0 history, then merged the M4.2 history. Both versions of the test scripts and milestone records were reconciled. The dependency lock contains the exact union of the two branch locks. Vite regenerated the tracked HTML, JavaScript and CSS from the merged sources.

| Check on the combined source | Local result |
| --- | --- |
| Offline Node suite | 76 passed, including all 43 Audit server and security regressions. |
| Existing browser suites | Both M4.0 collector suites and all six M4.2 handoff scenarios passed. Coverage includes SPA navigation, external referrals, the four-language privacy disclosure, editable prefill, consent, retry, mobile layouts and the independent manual contact form. |
| Handoff with Vercel's collector | A local receiver captured one script and three views across `/audit` → `/solutions` → Back. Interview, edits, selection, consent and the mocked send added zero views or custom events. Analytics payloads and HTTP referrers, URLs, history, storage and console output excluded synthetic handoff values and interview identifiers. Only the intercepted Formspree request contained the reviewed consultation payload. The business email, Maps address and three social links matched their source. |
| Build, routes and repository | Production build passed. Vercel's normalized rewrite passed ten SPA paths and nine API/analytics exclusions. Whitespace checks passed. The secret-pattern scan found zero matches across 87 text files including the generated site. Git confirmed `.env.local` is ignored and untracked. Lint is still unavailable because the repository lacks an ESLint configuration. |

The analytics component and privacy filter match the accepted M4.0 source. The handoff uses the existing contact endpoint and carries no identifiers into the router. The Audit handlers, provider configuration, exact-origin and fetch-metadata checks, Redis namespaces, 30-minute session TTL and 18-per-600-second interview limiter match the release base. The existing analyze WAF expectation is three POSTs per 600 seconds per IP.

**Deployed acceptance** remains specific to each SHA. The owner accepted the M4.0 feature Preview. The M4.2 feature Preview deployed successfully and required Vercel sign-in. Deployed collection on the combined release and actual mailbox delivery await independent confirmation. Record authenticated combined Preview results against the release SHA using the [release procedure](docs/AUDIT_CONSULTATION.md#combined-release-preview).

**Production remains pending.** The owner has declined additional paid subscriptions, including Vercel Pro. The commercial website still needs a hosting arrangement that permits its use, combined Preview acceptance and explicit Production authorization. Vercel-specific custom events remain deferred. [Vercel Hobby terms](https://vercel.com/legal/terms#4-hobby-plan)

## Production State

The owner reports the website live at https://www.bimcodesolutions.com. The repository contains a static React/Vite website and Vercel SPA rewrite configuration. The deployed commit, live hosting account/settings, automatic deployment trigger, and production contact endpoint have not been independently verified. No production deployment or contact submission was performed during M0.

The consultancy BIM Automation Audit remains available through contact inquiries. M1 adds `/audit` with workflow intake and a local input summary and is committed on `origin/main`. Its live deployment status has not been verified. The committed M2 baseline includes a disabled-by-default server function and assessment UI. The owner has now passed local live provider validation; deployed behavior remains unverified. No payment provider, report purchase, or conversion analytics implementation exists. M0 and M1 pushes succeeded; whether Git pushes trigger hosting automation remains unverified. No deployment command or external form submission was performed. M1.1 preserves the existing homepage demo placeholder.

## Current Business Objective

Build **BIMCode AI Automation Audit** around this commercial funnel:

Visitor → describes repetitive BIM/Revit workflow → AI performs structured diagnostic questioning → automation feasibility analysis → ROI/cost analysis → technical implementation recommendation → free preview / paid full audit → Automation Sprint / Retainer conversion.

Reach paid validation quickly with a narrow V1.

## Completed Existing Website Work

Verified from source, rather than claims of live delivery:

- React Router pages for home, solutions, case study, blog list and slug-based detail; `/products` redirect and not-found page. Unknown blog slugs return to `/blog`.
- Shared responsive layout/navigation and footer; light/dark theme with system preference and localStorage persistence.
- Homepage hero, demo placeholder, benefits, process, offers, outcomes, founder/about, and contact sections.
- Static consultancy offers, solution descriptions, and three blog articles in `src/data/content.js`.
- Case-study presentation covering a Revit production toolkit, tagging, exports, QA, scope extraction, drawing scanner prototype, and toolbar deployment. This is website content, not the implementation of those tools in this repository.
- Contact intent preselection, browser field validation, JSON endpoint submission/status handling, and email-app fallback. No Formspree-specific integration was found.
- Vite React build, Tailwind brand styling, and Vercel SPA rewrite.

M1.2 replaces the workflow demo's coming-soon placeholder with the owner-supplied Smart Piping Sheet Generator video. Legacy `LogosSection.jsx` and `CustomizationSection.jsx` are not mounted by `HomePage.jsx`.

## Product Roadmap

### M0 — Repository Baseline and Cross-Machine Handoff

Complete. Documentation/environment baseline committed separately as `4f279634a871ba2cab7dcc282be750e45e645774` and pushed to the configured GitHub remote (`origin/main`). Build and diff checks passed before committing. Only README, PROJECT_STATE, .env.example, and .gitignore were included; no secrets were found.

### M1 — AI Audit Product Surface

Complete, committed as `fe2b496dd89fc0e12579e469debd961e1dd83430` and pushed to `origin/main`. `/audit` includes the product hero, staged three-step explanation, validated workflow intake, local structured preview, edit action, and manual-review link to the existing contact form. A single Audit entry is available in desktop/mobile navigation. No external service, database, authentication, payment, or social integration was introduced. See M1 validation and Git handoff below.

### M1.1 — Production Proof + Distribution Metadata

Complete locally as preparation/documentation work. Existing placeholder remains functional; no public YouTube watch/share URL was found in repository source, public assets, or documentation. The section is already isolated in `src/sections/ProductDemoSection.jsx`, so a speculative refactor is unnecessary. Video publication is a separate content dependency, not a completed integration. Future video requirements, social destinations, event pipeline, and platform-specific content policies are documented below. M2 is not started.

### M1.2 — Production Workflow Demo

Complete and manually production-reviewed by the owner: the production workflow video is integrated with one `/audit` CTA. See validation and Git handoff below. M1.1 is now committed and pushed; its former missing-URL dependency is resolved.

### M2 — AI Audit Engine

Implemented locally: POST `/api/audit/analyze`, official OpenAI Responses SDK, shared strict schemas, data minimization, safe errors, usage logging, and structured assessment UI. Current official documentation verifies `gpt-6-astra`, Responses, Structured Outputs, and low reasoning effort. Local account access, Structured Output, and architecture quality passed the owner-reported M2.1 live test; deployed behavior remains unverified. Production blockers and validation are recorded in the M2 section below. M3 is not started.

### M3 — Dynamic Diagnostic Interview

Implemented locally with a server-owned, bounded interview and unchanged final assessment schema. Manual live/Preview validation and M3 Production activation remain pending; see the M3 handoff below.

### M4.0 — Website Analytics and Measurement Foundation

The React root uses `@vercel/analytics` 2.0.1 to measure published pageviews. The router supplies the page path. URL queries, fragments, unknown paths and saved identity traits are excluded.

**Initial local integration** passed 67 offline tests and the production build. Vercel rewrite normalization passed for eight SPA paths and six reserved paths. A browser running the built site and Vercel's collector against a local receiver produced one script load and five views across the initial visit, two links, Back and Forward. Redirects recorded their destinations once. Form edits, locale, theme and fragment changes produced no additional views. A synthetic saved identity suppressed pageviews on both initial load and navigation.

The whitespace check and secret-pattern scan passed, including the browser bundle. `.env.local` is ignored and untracked. The existing lint command still lacks an ESLint configuration.

**Earlier owner-observed deployed Preview evidence** applies to `fc7c08269340fe34b29ed35debb1662773fa997d` on `feature/m4-analytics`. The deployment reached Ready, the analytics JavaScript loaded, and the view request returned HTTP 200. The Preview environment filter worked. Vercel reported **1 visitor and 11 pageviews** across `/`, `/solutions`, `/audit` and `/case-study`. The dashboard showed the referrer `vercel.com`, country Bosnia and Herzegovina, device Desktop and OS Windows. The owner confirmed ingestion and reporting. Deployed request-body and header privacy were not inspected in that evidence.

**Release-readiness corrections** add the localized footer disclosure and limit detailed external-referrer suppression to the landing view. Origin-only referrals count from any source. Later SPA views can count without a referrer. Homepage anchors have no separate pageviews, privacy filters and content blockers can cause undercounting, and UTM attribution is unavailable. [Measurement and Preview checks](README.md#web-analytics-and-preview-verification)

**Local release review** passed 68 offline tests, the production build, whitespace checks and the secret-pattern scan of 81 text files including browser assets. Vercel rewrite normalization passed for ten SPA paths and seven reserved paths. Edge ran the built site with Vercel's collector and local receivers. Six synthetic referring origins counted normally. A detailed external landing was withheld, and subsequent views contained no referrer. A detailed same-origin landing counted without forwarding its referrer. Captured analytics bodies and HTTP `Referer` headers excluded the synthetic private markers. The footer disclosure opened by keyboard and rendered in all four languages.

Compared with main, the HTML adds the outbound `strict-origin` policy and the SPA rewrite additionally exempts `/_vercel/insights`. The configured response headers and Audit function settings match main. Local browser POSTs to stand-ins for both Audit endpoints carried the exact `Origin` and same-origin `Sec-Fetch-Site`. A mocked Formspree submission and the email fallback both passed. These checks concern application behavior and browser requests. Live Production headers, form delivery and Audit provider calls were outside this review.

#### Analytics technical acceptance

The owner accepted Preview commit `f7107d48b0a4f2d911db896bfb3c054fde5bacfa` on `feature/m4-analytics` based on these deployed observations.

- The analytics script loaded and `POST /_vercel/insights/view` returned HTTP 200. The payload contained the sanitized page URL and root path `/`. The browser address included `utm_source`, which the payload omitted. The HTTP `Referer` contained only the origin.
- The public analytics privacy disclosure rendered. The owner visually verified the English, Dutch, German and Bosnian versions. Switching languages produced no additional analytics requests in the observed session.

**Offline closure validation** passed all 68 tests, the production build and routing checks for ten SPA paths and seven reserved paths. The build reproduced the accepted assets. `git diff --check` passed, and the secret-pattern scan found zero matches in 81 text files, including the browser bundle. Fragment stripping passed the local tests. The deployed capture did not independently confirm fragment stripping.

**Production hosting remains unresolved.** The owner declined a Vercel Pro upgrade. Vercel restricts Hobby to personal or non-commercial use. This site promotes paid BIM services, so a hosting arrangement that permits commercial use remains an open decision before Production release. Vercel-specific custom event tracking is deferred. [Vercel Terms of Service, section 4](https://vercel.com/legal/terms#4-hobby-plan)

### M4.2 — AI Audit-to-Consultation Handoff

Visitors can request a consultation from a validated assessment on `/audit`. The in-memory review starts with editable intake details. Accepted clarification answers, feasibility, opportunities, recommendations and risks/unknowns each require selection. The visitor authorizes the reviewed content and explicitly sends it using the existing eight-field contact contract. The initial workflow summary uses intake text alone. [Architecture, limits, lifecycle and failure handling](docs/AUDIT_CONSULTATION.md)

Offline validation used 69 Node tests, including 43 audit server and security regressions, and six browser scenarios with intercepted audit and contact requests. Browser coverage includes edited and omitted fields, consent, duplicate prevention, error recovery, the missing-endpoint link, private data boundaries, four languages, both themes and 360/1366 px layouts. The production build, SPA/API route checks, diff hygiene and secret-pattern scan passed. The repository's pre-existing missing ESLint configuration still prevents `npm run lint`.

The default local production build exercises the missing-endpoint fallback. The browser suite also builds with a synthetic contact endpoint to exercise the send path. The Preview gate requires access to the feature deployment and its existing Formspree configuration. Actual mailbox delivery requires separate authorization. The release scope is the feature branch only.

### M4 — Automation Report and ROI Engine (earlier roadmap)

Not started. Produce workflow summary, automation feasibility and score, current manual effort, estimated annual effort, potential savings, assumptions, technical architecture, deterministic versus AI responsibilities, estimated implementation complexity, and recommended BIMCode engagement. Calculate arithmetic and ROI deterministically in application code whenever possible.

### M5 — Commercial Conversion

Not started. Implement free preview, paid full report, payment flow, Automation Sprint CTA, Retainer CTA, lead capture, and conversion analytics. Payment provider is undecided; do not invent one during M0.

Payment implementation belongs to M5. Verify provider availability for a Bosnia and Herzegovina registered business before selecting a provider. BIMCode application code must never directly store customer payment credentials; raw card data must not pass through BIMCode application servers. No payment SDK is present in M1.

### M6 — Knowledge-Grounded Recommendations

Not started. Ground recommendations in verified BIMCode capabilities and case studies. Candidate areas: Revit QA, connector inspection, MEP automation, tagging, print automation, AI-assisted model workflows, image/symbol recognition, and Revit family generation.

Current source supports website descriptions of QA, tagging, sheet/print/export automation, MEP workflows, pyRevit tooling, and experimental drawing recognition (`src/data/content.js`, `src/pages/CaseStudyPage.jsx`). These descriptions do not establish quantified customer results. Connector inspection and family generation need supporting evidence before capability claims. Keep experimental capabilities labeled as such.

### M7 — Distribution Engine

Not started. Publishable event examples: `PRODUCT_LAUNCHED`, `MAJOR_FEATURE_SHIPPED`, `CASE_STUDY_PUBLISHED`, `CUSTOMER_RESULT`, `NEW_AUTOMATION_CAPABILITY`, `WORKFLOW_DEMO_PUBLISHED`, `IMPORTANT_PRODUCT_LEARNING`.

Intended pipeline: meaningful product event → normalized content event → Astra generates platform-specific draft → human review/approval → platform adapter publishes. The normalized event should carry the factual source, event type, product/demo link, and supporting evidence so platform drafts share verified facts without copying identical text. Do not create posts for routine commits, formatting changes, dependency updates, internal refactors, or debugging noise.

Potential adapters: `LinkedInPublisher`, `InstagramPublisher`, `XPublisher`, `XingPublisher`. These are future architecture names, not implemented classes. Keep publishing behind platform abstractions, including LinkedIn, rather than coupling the website to social APIs. Verify each platform's posting API availability, account eligibility, permissions, and destination identifiers during M7. No credentials or API integrations are added in M1.1.

Owner-provided future publishing destinations (metadata only, no integration or publication performed):

- LinkedIn: https://www.linkedin.com/in/emin-avdovic-90210/
- Instagram: https://www.instagram.com/bimcode_solutions_/
- X: https://x.com/bimcodesolution
- XING: https://www.xing.com/discover/your-posts

The supplied XING URL is a user-facing posts-management destination, not a verified public profile or API publishing target. Retain it as owner-provided metadata; resolve the actual authorized destination during M7 without scraping account pages.

Adapt content for each platform; do not blindly copy the same text everywhere:

| Platform | Future content policy |
| --- | --- |
| LinkedIn | Professional product/build updates: problem, solution, technical insight, verified measurable outcome where available, and product/demo link. |
| XING | Professional/business-oriented version similar to LinkedIn, adapted to the platform and audience. |
| X | Short engineering/product updates with a concise hook, one insight, and product/demo link. Avoid long threads by default. |
| Instagram | Visual-first workflow screenshots, short clips, before/after visuals, concise captions, and product/demo links where supported. |

Human approval remains mandatory before publication. Do not invent measurable outcomes or claim publishing permissions have been verified.

YouTube is a proof/content source: selected public workflow videos can be referenced on the website and in social drafts. It is not currently an automated publishing destination; any YouTube posting or Data API work requires a separate later implementation. Intended path: production workflow video → website proof → social distribution → `/audit` → paid automation engagement.

### M8 — Analytics and Optimization

Not started. Track audit starts/completions, preview-to-payment conversion, report purchases, Sprint CTA conversions, Retainer leads, workflow categories, and common automation opportunities. Use real data to choose repeated workflows for standalone BIMCode products.

## Architectural Constraints and Decisions

### Product scope

Keep V1 narrow. Do not add user accounts, organizations, dashboards, subscription management, complex databases, generic AI chat, or a Revit add-in without clear justification. The target is a paid validation point.

### AI boundary

The model may classify workflows, ask diagnostic questions, identify automation opportunities, explain implementation options, and assist recommendations. Application code owns arithmetic, ROI formulas, input/schema validation, permissions, payments, pricing rules, and persistent state where needed. Future server hosting and persistence choices remain undecided.

### Security

No secrets in client bundles or Git. Validate server inputs and model outputs. Rate-limit public AI endpoints before production. Avoid sending unnecessary customer-sensitive BIM information to model APIs. The current optional `VITE_CONTACT_FORM_ENDPOINT` is public build-time configuration; it cannot hold a secret. `.env.example` is blank and `.env` variants are ignored, except the example.

### Commercial and BIM/Revit accuracy

Expose assumptions for AI-generated estimates. Savings and implementation costs are estimates, never guaranteed outcomes. Distinguish Revit API automation, pyRevit tooling, Python/offline processing, deterministic rules engines, computer vision, LLM reasoning, and workflows that cannot safely or reliably be automated. Prefer deterministic Revit API logic where safer; do not imply an LLM should directly manipulate Revit.

### M0 decisions

Preserve source, dependency versions, routes, styling, and deployment configuration. Document existing tooling defects rather than introducing a lint framework or refactor during M0. Retain the existing tracked `dist/` policy; any policy change requires separate scoped work. README contains durable setup information; this file contains milestone status and validation history. No `AGENTS.md` was found; `.agents/` contains no instruction files, and `docs/AI_TASKS.md` is empty.

## Cross-Machine Workflow

Before every new Codex session:

1. Read `AGENTS.md` if present.
2. Read `README.md`.
3. Read `PROJECT_STATE.md`.
4. Run `git status` and check the branch.
5. Inspect recent commits (`git log -5 --oneline`).
6. Verify the current milestone and exact next action.
7. Install from the lockfile on a fresh machine and run relevant validation before changing code.

At the end of every milestone:

1. Update `PROJECT_STATE.md`.
2. Mark milestone status.
3. Record meaningful architectural decisions.
4. Record tests, lint, and build results.
5. Record known defects or blockers.
6. Record the exact next action.
7. Record Git status and relevant commits.

The repository is the source of truth. Commit and push the reviewed handoff before switching machines; on the other machine, inspect local changes before pulling. Documentation left only in an uncommitted working tree is not transferable through Git. Use `git log` to identify the eventual M0 commit; do not invent a future commit hash here.

## M0 Validation History

Validation environment: Windows PowerShell, Node `v24.13.0`, npm `11.6.2`. Initial working tree was clean on `main` at `f58c1ec`.

| Check | Result |
| --- | --- |
| Installation | `npm ci --no-audit --no-fund --cache "$env:TEMP\bimcode-m0-npm-cache"` passed: 366 packages installed. Restricted attempts failed (npm exit-handler/cache error, then registry EACCES); the network-enabled retry succeeded. |
| Lint | `npm run lint` failed: ESLint 8.57.1 cannot find a configuration file. Pre-existing repository gap, unchanged by M0. |
| Production build | `npm run build` passed with Vite 7.1.9, 1,519 modules transformed. Warnings about old baseline-browser-mapping and Browserslist data; no dependency changes made. |
| Tests | Not run: no test script, suite, or runner exists. |
| Diff review | `git diff --check` passed. Reviewed tracked diff and new files; no source, lockfile, package, deployment configuration, or generated artifact changes remain. |
| Environment safety | `.env.example` contains only comments and an empty public variable. Ignore checks confirm `.env`, `.env.local`, and `.env.production` are ignored; the example is not. No secrets introduced in the four changed/new files. |

Early lint/build attempts while installation was incomplete failed because executables were unavailable; those are superseded by the completed-install results above. Dev/preview servers and live contact delivery were not exercised.

Final local Git state: modified `.gitignore` and `README.md`; untracked `.env.example` and `PROJECT_STATE.md`. Branch remains `main`, HEAD remains `f58c1ec6151fc99ef2b14c21bfccec9bb49f3fa0`. No changes staged, committed, pushed, or deployed. The production build reproduced the tracked output without a Git content diff. M0 is complete as documentation/baseline work despite the explicitly recorded pre-existing lint/test gaps; M1 is not started.

## Known Issues and Limits

- No ESLint configuration despite a lint script. M2 adds `npm test` with shared schema/server/provider tests alongside the original M1 tests; there is no broad repository browser regression suite.
- `src/sections/LogosSection.jsx` imports `partnerLogos`, which is not exported by `src/data/content.js`. It is unused by the current page graph; mounting it would require a fix.
- Generated `dist/` is tracked. Builds can dirty the working tree; review artifacts separately from source changes.
- Dependency installation reports deprecated packages, including ESLint 8. No dependency upgrade is included; installation with `--no-audit` is not a security audit.
- Production deployment settings, contact provider/delivery, and deployed revision remain unverified. Browser interaction and live production behavior are not covered by a build.

## M1 Architecture and Validation

Added files:

- `src/pages/AuditPage.jsx`: landing page, grouped accessible form, local summary, edit and manual-review CTA.
- `src/features/audit/workflow.js`: options, length limits, validation, normalized JSDoc model, frequency display helper.
- `src/features/audit/workflow.test.js`: four Node test cases covering normalization, required/invalid inputs, numeric bounds, and custom frequency semantics.

Modified source/docs: `src/App.jsx` (adds `/audit`), `src/components/Header.jsx` (one Audit navigation entry; wrapped navigation below the large breakpoint to fit tablet widths), `README.md`, and `PROJECT_STATE.md`. Existing forms, pages, global styles, dependency manifests/lockfile, and Vercel configuration are unchanged.

The existing tracked-output policy is retained. Build output updates `dist/index.html`, replaces `dist/assets/index-CCf3uH34.css` and `dist/assets/index-bQnARIPK.js` with the current generated CSS/JS. These are generated M1 changes, not hand-edited artifacts.

Decisions:

- React component state owns the draft and normalized preview; no localStorage, network submission, analytics, or persistence for intake data. Refresh/navigation clears it. Editing preserves the draft during the current page visit.
- Versioned object: `schemaVersion: 1`, `contact` (name/email/company/role), `workflow` (title/description/discipline/software/Revit version/frequency/manual effort/participants/pain point/desired outcome). Strings are trimmed; empty Revit version becomes null; software is allowlisted and deduplicated; numeric strings become numbers. No unrecognized fields are copied.
- Frequency uses daily/weekly/monthly/per project/custom plus positive integer occurrences. Custom requires an explicit interval in days; other types normalize intervalDays to null. No automatic annualization assumptions.
- Manual effort is a positive finite duration in hours/minutes, explicitly per person per occurrence. Participants are positive integers. Counts are capped at 10,000, custom intervals at 3,650 days, duration at 1,000 hours or 60,000 minutes; text fields have explicit limits.
- Field errors are associated with inputs, the first invalid field receives focus, and preview/edit transitions move focus to the relevant heading. Required work email uses basic format validation, not an invented company-domain restriction.
- Preview copy states that no AI analysis was generated or data sent. Manual review opens `/?inquiry=audit#contact` and explains that details are not transferred. Contact implementation stays unchanged.
- No new runtime dependencies. Temporary Playwright tooling used the installed Edge browser outside the repository; model tests use built-in Node tooling. Client validation is not a future server security boundary.

Validation on 2026-09-12:

| Check | Result |
| --- | --- |
| Baseline build before M0 commit | Passed, 1,519 modules; M0-only diff verified. |
| M1 production build | Passed, 1,521 modules; existing browser-data warnings remain. |
| Model tests | `node --test src/features/audit/workflow.test.js`: 4 passed, 0 failed. |
| Lint | `npm run lint`: same pre-existing missing ESLint configuration failure. |
| Routes in real browser | Local production preview: `/`, `/products` → `/solutions`, `/case-study`, `/blog`, `/#contact`, `/audit` passed. `/contact` retains its existing not-found behavior. |
| Intake and summary | Required fields, invalid email, zero duration, fractional participants, missing custom period rejected. Valid custom frequency, software selection, preview, keyboard focus, and edit retention passed. |
| Responsive / theme | Edge checks at 360, 390, 768, 1024, and 1440px passed with no horizontal overflow and visible Audit navigation. Screenshots captured; mobile page visually inspected. Dark mode passed. |
| Contact / privacy | Manual-review CTA opens existing contact with audit selected. Return to Audit clears inputs. Zero POST requests and zero uncaught page errors in the browser checks. No external submission performed. |
| Direct routing | Direct local `/audit` navigation passed; unchanged Vercel catch-all SPA rewrite covers `/audit`. Live Vercel deployment was not tested. |
| Scope / secrets | Final diff reviewed, `git diff --check` passed; no credentials or new environment variables added. |

No M1 blocker found. Live production/contact delivery remains outside this validation. Local browser-check scripts/screenshots are temporary verification artifacts, not required runtime dependencies or canonical handoff files.

## M1.1 Production Video Handoff (Historical; Resolved in M1.2)

Resolved in M1.2: the former `BLOCKED_CONTENT: production workflow video requires public YouTube watch/share URL` dependency is satisfied by the owner-supplied https://youtu.be/IUdbeoPnSf8. The following records the earlier M1.1 requirements; current implementation details are in the M1.2 section below.

Required owner input is a selected public `https://www.youtube.com/watch?v=<VIDEO_ID>` or `https://youtu.be/<VIDEO_ID>` URL. These are format examples, not video links to embed. No public video URL is currently recorded in repository source, public assets, or docs. The reported YouTube Studio upload-management URL cannot be embedded; do not use it, scrape Studio, or invent an ID. The checked-in MP4 asset is not a supplied public YouTube URL and was not substituted for the requested content.

Keep the current working placeholder until the URL arrives. `src/sections/ProductDemoSection.jsx` already contains the entire section, including its `aspect-video` frame and existing borders/cards, and is mounted by `HomePage.jsx`. No code refactor was needed to localize the future replacement. M1.1 does not change user-facing copy, introduce a dormant iframe, or imply that the demo is available.

When the public URL is supplied and public playback/embedding is verified, make the replacement in `ProductDemoSection.jsx`:

- Eyebrow: `WORKFLOW DEMO`.
- Heading: `See a real Revit automation workflow in production.`
- Supporting copy: briefly describe the actual video's Revit-native automation and the repetitive production steps it removes; verify the claim against the selected video, with no invented metrics.
- Replace the placeholder with a responsive 16:9 YouTube iframe, keeping the existing card/border language and desktop/tablet/mobile behavior.
- Use an accessible descriptive title, lazy loading, no autoplay, no background playback, and no extra video library. Prefer the privacy-enhanced `www.youtube-nocookie.com` embed domain after compatibility checks.
- Add exactly one CTA below the video: `Analyze Your Workflow`, linking to `/audit`. Avoid adding duplicate CTAs around the demo.
- Validate public playback, keyboard access, layout, and navigation before marking the content dependency resolved. Do not treat this as a YouTube Data API or automated posting integration.

## M1.1 Validation and Scope

Validation date: 2026-09-12. M1's existing commit was reviewed against its parent; the changes contain only the intended Audit source/tests, README/state updates, and generated output. No secrets or credentials were found. Tests and build passed before confirming the M1 push. The starting working tree was clean, so no duplicate M1 commit was created.

Only `PROJECT_STATE.md` changed in M1.1. Application source, dependencies, environment variables, routes, homepage sections, and deployment configuration remain unchanged. Production builds reproduce the tracked artifacts without a content diff. No API integration, adapter class, credentials, social posts, payment, authentication, database, or M2 work was introduced.

| Check | Result |
| --- | --- |
| Existing tests | `node --test src/features/audit/workflow.test.js`: 4 passed, 0 failed. |
| Production build | `npm run build`: passed, 1,521 modules. Existing browser-data warnings remain. |
| Diff validation | `git diff --check` passed; documentation-only diff inspected for scope and credentials. |
| Local browser routes | Edge production preview: `/`, `/audit`, `/solutions`, `/case-study`, `/#about`, `/#contact` passed. `/about` and `/contact` preserve the existing not-found response; no new routes were added. |
| Demo | Existing coming-soon heading and placeholder render; no iframe, broken embed, or video player was added. |
| Responsive | Homepage/demo checks at 360, 768, and 1440px passed without horizontal overflow; screenshots captured. No uncaught page errors. |
| Preview server | Existing local server on port 4173 used; an attempted second preview process correctly refused the occupied port. |

Pre-existing lint configuration and other known issues above remain unchanged. Production deployment and a real YouTube video's playback are unverified; public video playback cannot be tested until the content URL is supplied. M1.1 preparation is ready for review, with this content dependency explicitly open.

## M1.2 — Production Workflow Demo

Status: complete; manual production review passed, as confirmed by the owner on 2026-09-12. M1.1 was reviewed as a documentation-only diff with no secrets, validated with tests/build/diff checks, committed as `22708f8ad3958b5fb9e5e7ede764a066ef494867`, and pushed successfully to `origin/main` before M1.2 changes began.

First production workflow proof asset (title and subject supplied by the owner):

- Video title: **Revit Automation Demo: Smart Piping Sheet Generator (Production Workflow)**.
- Public URL: https://youtu.be/IUdbeoPnSf8
- YouTube ID: `IUdbeoPnSf8`.
- Embed: https://www.youtube-nocookie.com/embed/IUdbeoPnSf8
- Section heading: **Smart Piping Sheet Generator**.

Implementation: only `src/sections/ProductDemoSection.jsx` changes application behavior. A single local metadata object defines title, accessible video title, ID, description, and four factual tags (Revit, Piping, Sheet Automation, Production Workflow). The existing section/card/layout is reused. The iframe uses responsive 16:9 sizing, lazy loading, a descriptive title, fullscreen permission, and strict-origin-when-cross-origin referrer policy. No autoplay parameter or autoplay permission is present. One primary `Analyze Your Workflow` CTA below the video links to `/audit`. There is no video library, API integration, AI claim, or unsupported savings claim.

M1.2 changed files: `src/sections/ProductDemoSection.jsx`, `PROJECT_STATE.md`, and regenerated tracked `dist/index.html` plus hashed CSS/JS assets (old hashes replaced by the build). No other homepage sections, forms, routing, dependencies, credentials, or deployment settings changed.

Future M7 event: `WORKFLOW_DEMO_PUBLISHED`, using this public video as source evidence and `/audit` as the product destination. Eligible for platform-specific draft generation after the website release is verified; no application event dispatcher, post generation, API call, or publication is implemented. First-post context: a real repetitive Revit piping documentation workflow, production automation, the sheet preparation/documentation steps it removes or simplifies, and an invitation to analyze another workflow at `/audit`. Human review must verify claims against the video before publication; do not invent measured savings.

Validation on 2026-09-12:

- All existing model tests: 4 passed, 0 failed (`node --test src/features/audit/workflow.test.js`).
- Production build passed (`npm run build`, 1,521 modules); existing browser-data warnings remain.
- `git diff --check` passed; scope and credential review found no unrelated changes or secrets.
- Edge browser: homepage and iframe render, correct privacy-enhanced URL/title/lazy/fullscreen attributes, exactly one demo CTA, CTA opens `/audit`, and `/solutions` and `/case-study` load.
- About/contact remain homepage sections (`/#about`, `/#contact`). Direct `/about` and `/contact` retain existing not-found behavior; no routes were changed.
- Frame ratio and no horizontal overflow verified at 360, 768, and 1440px; screenshots captured. No uncaught page errors.
- Restricted browser access initially could not load the external player. Network-enabled verification returned HTTP 200 for the embed, loaded the YouTube HTML5 player, and observed its video paused at time 0. No autoplay occurred. The owner subsequently confirmed that M1.2 passed manual production review.

## M2 — Secure Astra Analysis Backend

M2 implementation: **COMPLETE**. M2 production activation: **PENDING**. The owner confirmed local/offline review passed. Closure validation repeated all 15 tests, production build, Vercel routing validation, and diff checks successfully. No live OpenAI call or backend enablement was performed. M3, payments, authentication, database, and social publishing were not started.

### Architecture and dependencies

- Endpoint: `POST /api/audit/analyze`, Vercel Node.js Web Standard function (`export default { fetch }`), 60-second max duration, no Express/persistent server framework.
- Official SDK `openai@7.15.0`; `zod@4.6.2` for shared input/output validation and Structured Outputs. Both pinned as production dependencies. No other production dependency added.
- Model: server default `gpt-6-astra`; Responses `responses.parse()` with `zodTextFormat`, reasoning low, verbosity low, 4,000 output tokens, 45-second SDK timeout, no retries, `store: false`. No tools, streaming, background mode, or conversation persistence.
- Stable server instruction prefix establishes BIM/AEC/Revit expertise, deterministic automation preference, transaction/version/standards constraints, uncertainty, and no economics or unsupported capability claims. User JSON is treated as untrusted workflow data, not instructions.
- `shared/audit-options.js` centralizes the existing M1 limits/enums. Strict normalized input validation runs in both browser normalization and server request handling. Field types, lengths, enum values, custom interval rules, numeric bounds, and unknown keys are checked. No coercion of HTTP input types.
- Model data is allowlisted qualitative workflow context. Name, email, company, role, duration, participant count, and occurrence counts do not enter the model request. Free-text anonymization is not claimed; the UI tells visitors to remove sensitive data before analysis.
- Strict output includes summary, feasibility estimate/score/rationale, classification, up to five opportunities, technical architecture, risks, unknowns, and recommended engagement. No ROI/cost schema fields. SDK-parsed output is independently validated again; the browser also validates before rendering escaped React text.
- UI: intake → local review → explicit Analyze Workflow → loading → assessment or controlled retryable error. Duplicate submissions and editing while loading are disabled. Draft remains on errors; editing clears the assessment. No automatic lead capture/email or database persistence.
- Safe usage logs include model, input/output tokens, cached input tokens, and safe failure category/status only. No submitted text, identities, provider messages, stack traces, or keys are logged by the application.

### Files and environment

Added:

- `api/audit/analyze.js` — function entry point.
- `server/audit/handler.js`, `provider.js` — bounded HTTP handling, minimized provider request, instructions, controlled responses, usage logging.
- `server/audit/fixtures.js`, `handler.test.js` — synthetic offline fixtures and boundary/schema/SDK transport tests.
- `shared/audit-options.js`, `audit-input.js`, `audit-result.js` — shared options and contracts.
- `src/features/audit/AuditAnalysis.jsx` — request/loading/error/result UI.
- `scripts/dev-api.js`, `scripts/check-audit-live.js` — local adapter and explicit billable synthetic provider smoke test.
- `docs/AUDIT_BACKEND.md` — architecture, operations, pre-production checks, and official source references.

Modified: `.env.example`, `README.md`, `PROJECT_STATE.md`, `package.json`, `package-lock.json`, `src/features/audit/workflow.js`, `src/pages/AuditPage.jsx`, `vite.config.js`, `vercel.json`, and regenerated `dist/` index/CSS/JS. Existing contact form, homepage/video, navigation, routes, and other pages remain unchanged.

Server environment: `OPENAI_API_KEY` (secret), `OPENAI_MODEL` (default `gpt-6-astra`), `AUDIT_ANALYSIS_ENABLED` (default disabled; exactly true enables), `AUDIT_ALLOWED_ORIGIN` (exact browser origin). Existing public `VITE_CONTACT_FORM_ENDPOINT` remains unchanged. No real key is present in `.env.example`; server variables never use a VITE prefix.

### Abuse protection and production blockers

Implemented: POST-only, JSON/uncompressed request checks, 32 KiB limit on declared and streamed bytes, strict schema, exact configured Origin and Fetch Metadata checks, no CORS allow headers, fixed server-controlled model/output/time settings, no-store responses, and a fail-closed enable flag. Origin checks and disabled UI buttons are not authentication or rate limiting.

**No deployment-wide rate limiter is configured or verified.** Keep `AUDIT_ANALYSIS_ENABLED=false` until a Vercel Firewall rate-limit rule or equivalent trusted distributed/edge protection for POST `/api/audit/analyze` is configured and tested across production/preview aliases. A serverless process-local counter is deliberately not presented as protection. See `docs/AUDIT_BACKEND.md` for release procedure.

Remaining blockers:

1. Provision the key server-side and verify this account can call `gpt-6-astra`; run the explicit synthetic live test. No key was available in the process or `.env.local` during this session.
2. Configure and verify deployed rate limiting and provider spend controls before enabling public paid calls.
3. Verify actual Vercel project settings/function deployment, environment scope, max duration, and direct API routing on a protected preview. Local routing checks do not prove a live deployment.

The M2 code is reviewable, but M2 must not be marked ready for production or advanced to M3 until these checks are resolved. Payment, persistent sessions, and dynamic interviewing remain out of scope.

### Validation on 2026-09-12

| Check | Result |
| --- | --- |
| Baseline | Clean `main` at `19c0e1e`; original 4 tests and production build passed before edits. |
| SDK verification | Official Astra/Structured Outputs pages opened; installed SDK source confirms Responses parse and Zod helper. Pinned SDK transport test passed with an intercepted synthetic response, no network call. |
| Offline tests | `npm test`: 15 passed, 0 failed (original 4 plus 11 server/schema/provider/routing cases containing multiple rejection checks). Covers strict input, minimization, output validity, limits, origin, disabled config, auth/model errors, timeout/network, refusal, incomplete responses, safe logs, and request configuration. |
| Build | `npm run build` passed, 1,620 modules. Existing browser-data warnings remain; Zod introduces two harmless Rollup comment-annotation warnings. No dependency warning fixes included. |
| Lint | Still fails due to pre-existing missing ESLint configuration. |
| Local HTTP | Real local function adapter through Vite proxy returns controlled 503 with missing enablement/key, retaining draft. No model call. |
| Browser | Mocked success, duplicate lock, result focus/sections, rate-limit and malformed-success errors, edit retention/result clearing, and manual contact CTA passed. Existing homepage/video, products redirect, solutions, case study, blog, about/contact anchors passed with no uncaught page errors. |
| Responsive | Assessment checked at 360, 768, 1440px with no horizontal overflow; mobile screenshot inspected and dark mode checked. Success content was explicitly a test fixture, never a production fallback. |
| Vercel routing | API paths explicitly excluded from SPA rewrite. Vercel's temporary `@vercel/routing-utils` converted/normalized the rewrite with no error; unit checks cover API exclusion and SPA paths. Actual deployment remains unverified. |
| Secrets / scope | No real credentials introduced. Built assets contain no OPENAI_API_KEY, server model instructions, or provider schema-name marker. Final source/diff review and `git diff --check` passed. |
| Live API | Not performed. `npm run test:live` exists as an explicit billable test using synthetic input; it never runs with npm test. |

## Current Git Handoff and Exact Next Action

Branch: `main`. M2 implementation closure uses the dedicated commit message `feat: add secure Astra audit backend`, following `19c0e1e4af39af3369c896d687293d42931ab3fb` (M1.2). Resolve the closure commit hash and remote synchronization from `git log -1` and `git status`; do not infer activation from a Git push. Only intended M2 source, tests, configuration, documentation, and generated assets are included. No credentials were introduced. `AUDIT_ANALYSIS_ENABLED=false` remains the default; the endpoint requires explicit enablement before provider calls. The standalone billable live test requires explicit invocation and was not run. No backend enablement or M3 work was performed.

Exact next action: await a separately authorized production activation task. Implementation review is complete. That task must provision server configuration on a protected environment, verify model access with the explicit live test, and configure/test deployment-wide rate limiting and Vercel function routing. Only then enable analysis and evaluate real assessment quality before production approval. Do not paste credentials into chat or commit them. M3 remains **Dynamic diagnostic interview / follow-up questioning**, not started and not authorized by this task.


## M2.1 ? Production Activation and Live Astra Validation

Status: **PREVIEW COMPLETE**. M2 implementation: **COMPLETE** at `253b64118ba0b96e027d4578b4addd713f25d909`; M2 production activation: **PENDING**. This section supersedes historical M2 payload descriptions that excluded operational counts.

Model allowlist now preserves frequency type/occurrences/custom interval, manual duration/unit/per-person basis, and participants alongside technical workflow text. Contact name/email/company/role and financial fields remain excluded. Instructions allow qualitative context only, prohibit annual/financial arithmetic, and retain deterministic Revit API first guidance. Usage logging adds reasoning and total tokens without public UI exposure. The explicit synthetic live test now exercises six-person weekly piping QA and prints schema/usage/timing plus synthetic output for manual review.

Local live validation: **COMPLETE**. Vercel Preview validation: **COMPLETE**. Distributed rate limiting: **CONFIGURED AND VERIFIED**. Production activation: **PENDING**.

Owner-reported explicit live provider validation: **PASS** (`live_audit_schema_passed`). Model: `gpt-6-astra`; elapsed time: **19.802 s** (19,802 ms); input tokens: **786**; output tokens: **1,061**; cached input tokens: **0**; reasoning tokens: **0**; total tokens: **1,847**. Structured Output schema: **PASS**. Qualitative architecture gate: **PASS**. This records the owner's completed run and manual review; no additional billable call was made for this checkpoint.

The reported review confirms deterministic Revit API/rules first, read-only inspection before controlled corrections, AI outside the deterministic execution engine, Revit API constraints, and worksharing/transactions/rollback considerations. No financial ROI arithmetic, guaranteed savings, or unsupported capability claims were reported. The supplied evidence identifies no prompt/schema defect requiring correction. Prompt and schema remain unchanged in this checkpoint. Observe joining artifacts such as `Externalprocessing`, `systemconfiguration`, and `controlledcorrections` during Preview; no systematic defect is established and no speculative text post-processing was added. Token usage is measured; production cost-budget acceptance and deployed latency remain separate gates.

Current rate-limit status: **RATE_LIMITING_CONFIGURED_EXTERNALLY** (owner-verified Preview). Production enablement and M3 were not started.

The operational runbook in docs/AUDIT_BACKEND.md contains exact existing variables, Preview-only steps, 3 POST requests per IP per 600-second WAF recommendation, coverage verification, timeout/error matrix, troubleshooting, and the explicit activation checklist. SDK timeout remains 45s, browser 55s, Vercel 60s; output cap remains 4,000 with low reasoning/verbosity.

Validation checkpoint: all 18 offline tests PASS; production build PASS with existing browser-data and Zod comment warnings; Vercel routing normalization/API exclusions PASS; git diff --check PASS; repository/generated-asset secret-pattern scan PASS. .env.local is ignored and untracked, confirmed through Git metadata without reading its contents. Existing preparation is already committed as `96871e1`; this checkpoint updates only PROJECT_STATE.md and docs/AUDIT_BACKEND.md with the authorized message `chore: prepare Astra audit production activation`. No history rewrite is needed.

Exact next action: configure a protected Vercel Preview with server-only variables and exact Preview origin, verify external rate limiting/alias coverage, deploy Preview, and run the runbook's end-to-end success/error/routing/log checks. Keep Production AUDIT_ANALYSIS_ENABLED=false/unset. Production remains pending all activation gates and explicit authorization; M3 is not started.



## M2.1 Preview closure (2026-09-13)

Preview end-to-end validation: **COMPLETE**. Distributed WAF rate limiting: **CONFIGURED AND VERIFIED** (`RATE_LIMITING_CONFIGURED_EXTERNALLY`). Production activation: **PENDING**. Evidence is owner-reported; no additional live provider request was made for this checkpoint.

Browser -> Vercel Function -> `gpt-6-astra` -> assessment UI: **PASS**. Three POST `/api/audit/analyze` requests returned HTTP 200, with three successful Astra requests in function logs. The next request was rate-limited; Firewall Overview showed **Rate Limited: 1**, and it did not produce another normal Astra function invocation.

Verified active rule: `rate-limit-audit-analysis`; exact path `/api/audit/analyze`; method `POST`; strategy **Fixed Window**; limit **3 requests**; window **600 seconds**; counting key **IP Address**; action **Too Many Requests (429)**. This establishes enforcement on the tested Preview; Production/other alias coverage must be confirmed before activation.

Stable Preview origin: **exact hostname not supplied in the evidence and not recorded in repository configuration**. Do not substitute a synthetic hostname or infer an alias from the branch name. Record the tested canonical origin from the operator before Production handoff. Development branch: `preview/audit-astra`.

HTTP 429 now displays "You've reached the analysis limit. Please wait a few minutes and try again." before parsing any body, including non-JSON external responses. Other server/provider failures retain the existing temporary-unavailable message. No firewall details appear in the UI. Deterministic regression tests cover JSON/HTML/empty 429 responses and generic server errors.

Production remains disabled. M3 has not started. Before Production activation: record the exact tested origin, confirm Production origin/environment and WAF alias coverage, close the remaining cost/error/secret-isolation checklist items, and obtain explicit enablement authorization. Preview evidence alone is not authorization to enable Production.

Closure checks: 20 offline tests PASS; production build PASS (existing dependency warnings); Vercel routing normalization and API exclusions PASS; git diff --check PASS; repository/generated-asset secret-pattern scan PASS. .env.local remains ignored and untracked; its contents were not read. Checkpoint: `chore: close Astra preview validation` on `preview/audit-astra`.


## M2.2 Production Activation Preparation

Status: **READY FOR PRODUCTION CONFIG**. M2.1 Preview: **COMPLETE**. Production activation: **PENDING**; M3 not started.

Preview delta reviewed before integration: `cc690eb` (documentation blank line to trigger Preview) and `7999d2b` (429 UX helper/tests, PROJECT_STATE, AUDIT_BACKEND, tracked generated assets). No unrelated changes. Fetched origin; main was current at `86180f4`. Fast-forward integration landed at `7999d2bf6b46f4a4595e7fb7d3198dc3be25c041`, preserving history without conflicts. `preview/audit-astra` is retained until Production verification. This preparation documentation is a separate follow-up commit; use `git log -1` for its final hash.

Canonical origin: **VERIFIED** by read-only HEAD requests on 2026-09-13 at 09:43 UTC. Apex HTTPS returns 308 to `https://www.bimcodesolutions.com/`; www returns 200 HTML. Current single-origin API configuration should use `https://www.bimcodesolutions.com`, without trailing slash. No origin/CORS code or WAF behavior changed.

Production environment: **PENDING**, developer configures privately. Production deployment after configuration: **PENDING/unverified**; a main push may trigger hosting automation, not prove activation. Production smoke test/OpenAI/usage/client isolation/contact check: **PENDING**, not performed. Production WAF scope/enforcement: **PENDING**; Preview rule is configured and verified. Exact Preview hostname remains unrecorded. No secret values inspected or stored; .env.local remains ignored/untracked.

Exact remaining action: follow docs/AUDIT_BACKEND.md M2.2 manual steps to configure Production-only variables, deliberately enable and redeploy, submit one synthetic workflow, verify HTTP 200/rendering/safe usage/client isolation/Production WAF/contact behavior, and record evidence. Prefer WAF configuration/log verification over unnecessary paid calls. Do not mark M2.2 COMPLETE before real Production validation.

M2.2 validation: before integration and again on integrated main, all 20 offline tests PASS, production build PASS (existing dependency warnings), routing normalization/API exclusion PASS, git diff --check PASS, and repository/generated-asset secret-pattern scan PASS. No local env file is tracked; .env.local ignore rule verified. Only the two operations documents changed after integration.


## M2.2 Production activation closure (2026-09-13)

Production activation: **COMPLETE**. Production smoke test: **PASS**, based on owner-reported Production evidence. This closure supersedes the earlier preparation/Preview status snapshots; no additional live API call was made by Codex.

- Canonical origin: `https://www.bimcodesolutions.com`; tested URL: `https://www.bimcodesolutions.com/audit`. Production origin validation: **PASS**.
- Environment: `production`; branch: `main`. Vercel Production function invocation succeeded.
- `POST /api/audit/analyze`: **HTTP 200**; assessment rendered successfully in the browser.
- External call confirmed: `POST https://api.openai.com/v1/responses` (OpenAI Responses API).
- Model: `gpt-6-astra`. Execution duration: approximately **20.2 seconds**.
- Usage: input tokens **774**; output tokens **1,031**; cached input tokens **0**; reasoning tokens **0**; total tokens **1,805**.
- WAF remains configured externally: `rate-limit-audit-analysis`, POST `/api/audit/analyze`, Fixed Window, **3 requests / 600 seconds / IP**, **429 Too Many Requests**. Preview enforcement was previously verified; this Production report confirms the rule remains configured, without claiming a new Production blocked-request test.
- Secret isolation: **PASS (observed)**; owner reports no client-side secret exposure. No secret values or local environment contents were inspected or recorded for this checkpoint.

M3 can be the next milestone, but has not started and requires a separate instruction. No application, prompt, schema, environment, or WAF changes were made for this documentation closure. Historical unchecked items without supplied evidence (such as a separate contact regression result or the exact Preview hostname) are not fabricated as passed.

Closure validation: all 20 offline tests PASS; production build PASS with existing dependency warnings; routing validation PASS; git diff --check PASS; repository/generated-asset secret-pattern scan PASS. .env.local is ignored and untracked, verified using Git metadata only. Closure commit message: `chore: close Astra production activation`; branch main.


## M2.3 Social Footer + Header Language Selector

Status: **COMPLETE locally / READY FOR REVIEW**. Baseline was clean main at `8342c38f9ede288489e2df66be7eb0543021f183`; the original 20 tests and build passed before changes. No AGENTS.md was found. No commit, push, deployment, real audit request, secret inspection, backend/WAF/payment change, or M3 work was performed.

Locales: English (`en`, default), Netherlands Dutch (`nl`), German (`de`), and Bosnian (`bs`). Static translations are centralized in src/i18n/translations.js, with English source-string fallback. A small React context provides t/locale/setLocale; no translation service, runtime LLM translation, or new dependency. Selection persists in localStorage under bimcode_locale and updates html lang. Invalid/missing/blocked storage falls back safely. Header uses a keyboard-accessible native select with language names/globe, visible focus, and separate desktop/mobile placement within the existing nav pattern. Navigation switches to the wrapping layout below xl to accommodate longer translations.

Localized content covers navigation, homepage, offers/solutions, case study, about/contact, blog, not-found page, footer, audit headings/form/static result labels, validation and service-status messages. Audit and contact payload values remain canonical; user text and generated Astra prose are not translated. Generated prose retains English language annotations, and other locales see a neutral English-assessment note. No schema or provider changes. Language switches preserve current React form state.

Footer social links: LinkedIn https://www.linkedin.com/in/emin-avdovic-90210/ ; X https://x.com/bimcodesolution ; Instagram https://www.instagram.com/bimcode_solutions_/ ; XING https://www.xing.com/discover/your-posts . Icons are monochrome 19px, in 40px focusable links with accessible labels, target=_blank and rel=noopener noreferrer. XING is the exact owner-supplied discover/your-posts destination, not a claimed public company profile. Social posting remains manual/approval-based until M7.

YouTube: **OMITTED / public channel URL pending**. Repository search found only the existing video https://youtu.be/IUdbeoPnSf8 and its embed, not a verified public channel URL. No channel was guessed; the homepage video stays intact.

Created: src/i18n/LocaleProvider.jsx, locale.js, translations.js, locale.test.js; src/components/LanguageSelector.jsx and SocialLinks.jsx; src/data/social-links.js.
Modified: README.md, PROJECT_STATE.md, package.json test glob, src/main.jsx, src/index.css (localized compound wrapping), Header/Footer/ThemeToggle, public page and section components, AuditAnalysis presentation, and tracked generated dist assets. No dependency versions/lockfile or backend files changed.

Validation: 26 deterministic tests pass (original 20 plus six locale/persistence/fallback/catalog/payload/social tests). Production build, routing validation, diff checks, and secret-pattern scan repeated for closure. Existing browser-data and Zod annotation warnings remain. .env.local remains ignored/untracked; contents not read.

Browser verification used the existing temporary Playwright/Edge installation, not a new repository dependency: all four locales across /, /solutions, /case-study, /audit, /blog and a blog detail, plus /#about and /#contact; /about and /contact retain their existing localized not-found behavior. Widths 360, 768, 1280, and 1440px passed overflow checks after enabling wrapping for long translated compounds. German mobile screenshot inspected. Keyboard selector and refresh persistence passed. Known catalog English-copy gaps on these rendered pages: none (proper names/technical terms intentionally retained).

Audit regression: per-locale synthetic forms normalize to unchanged Mechanical/weekly/hours/Revit values; mocked success renders unchanged English prose, locks duplicate submissions, and preserves inputs on edit. HTML 429 responses display the localized limit message. Contact regression: intent query selection and synthetic email-app fallback status passed in all four locales, without sending email. Browser-managed native validation messages follow browser settings. Footer destinations/labels/rel/target checked; no social account navigation/posting was performed.

Known scope limits: Astra generated prose remains English; multilingual AI output and locale-prefixed SEO routes are future enhancements. No speculative hreflang. Static translations are ready for owner review; no independent native-speaker sign-off is claimed. Public YouTube channel URL is missing.

Exact next action: review wording and layout in all four locales and the supplied social destinations; provide a verified public YouTube channel URL if one should be added. M2.3 remains uncommitted/unpushed for review. Next milestone is M3 Dynamic diagnostic interview / follow-up questioning, not started.


## M3 Dynamic Diagnostic Interview handoff (2026-09-13)

M3 implementation: **COMPLETE locally**. Offline validation: **PASS**. Live Astra interview validation: **PENDING**. Preview store/WAF/end-to-end validation: **PENDING**. M3 Production activation: **PENDING; not enabled or deployed**. M2.2 Production and M2.3 localization/social work remain complete; M2.3 was committed/pushed at `03daf99`, superseding its prior local-review snapshot. **M4 Deterministic ROI / effort / payback engine is not started.**

Architecture: review -> POST `/api/audit/interview` -> zero to four focused questions -> POST `/api/audit/analyze` -> existing assessment. Both endpoints reuse the secure HTTP boundary. A 30-minute shared Redis REST session owns minimized workflow/history, question IDs, phases, reserved call counts and cached result. Atomic compare-and-set prevents simultaneous/replayed requests from generating duplicate provider calls. An external store is needed to enforce this across serverless instances; there is no in-process production fallback. Contact identity is removed before storage/model calls. Original intake is preserved on restart.

Strict decision contract: status (`needs_clarification` or `ready_for_assessment`) plus nullable question (`text`, short internal `reason`, fixed enum `topic`). The server validates the combination and single-question punctuation, creates question IDs, and omits reason/topic from public replies. Prior topics and normalized duplicate questions cannot repeat; skipped/unknown responses remain unresolved evidence. The final `auditResultSchema` is unchanged and receives compact validated answers. Semantic question quality is a live review gate, not proven by schema tests.

Limits: **4 questions, 4 decision calls, 1 final assessment call per session**; after answer four there is no extra decision. `gpt-6-astra`, low reasoning/verbosity, 600 decision output tokens/15-second timeout versus 4,000 final output tokens/45-second timeout, no SDK retries/tools/search. Zero-question path uses two model calls; maximum path uses five. Reservation failures/outages fail closed; a crashed worker may require a fresh interview rather than another paid call on the same session.

Frontend: one question/textarea, deterministic question count, localized Continue/Skip/Retry/Restart, duplicate-request lock, preserved intake, controlled error handling, English model-content notice and temporary-state notice. Static UI supports en/nl/de/bs; canonical values and English generated prose stay unchanged. Product event names/triggers are documented for future analytics without a vendor or personal payloads.

WAF blocker: existing `rate-limit-audit-analysis` remains externally configured for POST `/api/audit/analyze`, Fixed Window, **3 / 600 seconds / IP**, 429. Add `rate-limit-audit-interview` for exact POST `/api/audit/interview`, Fixed Window, **18 / 600 seconds / IP**, 429. Maximum completion is five interview requests plus one final request; 18 allows three full interviews (15 requests) and one retry per audit (3). Retain final limit3. Ensure broader rules do not still impose3 on interview. No WAF changes performed; configure/verify on Preview before M3 enablement. New `AUDIT_INTERVIEW_ENABLED=false` is the safe default. Private Preview state-store variables are required; no environment values were inspected or modified.

Created source/test files: `api/audit/interview.js`; `shared/audit-interview.js`; `server/audit/interview-service.js`, `interview-store.js`, `interview.test.js`; `src/features/audit/interview-client.js`, `interview-client.test.js`.

Modified: `.env.example`, `vercel.json`, `scripts/dev-api.js`, `server/audit/handler.js`, `handler.test.js`, `provider.js`, `src/features/audit/AuditAnalysis.jsx`, `analysis-errors.js`, `src/i18n/translations.js`, README, this state file, docs/AUDIT_BACKEND.md, and tracked generated dist assets. No dependency/package-lock changes. The external Redis REST service is a new infrastructure requirement, not an installed package.

Validation: baseline26 tests passed before changes; now **45 offline tests PASS**. Tests cover zero/one/multiple questions, max turns/calls, duplicate topics/text, skip/unknowns, invalid decision/answer payloads, identity minimization/canonical enums, final answer context, concurrent/replayed requests, storage outage, expiry, strict SDK transport, restart/stale responses, HTML429 and non-JSON failures. Production build PASS with existing browser-data and Zod annotation warnings. `npm run lint` remains blocked by the pre-existing missing ESLint configuration; no new lint success is claimed. Routing normalization PASS, including both API endpoints excluded from SPA fallback. git diff --check PASS. Repository/generated-asset secret-pattern scan PASS; no server prompt/config names in browser assets. `.env.local` remains ignored/untracked; contents were not read. No real OpenAI or Redis calls were made.

Browser regression: **PASS** against the built site using the existing temporary Playwright/Edge installation, no new repository dependency. All en/nl/de/bs routes (home, solutions, case study, blog/detail, audit, About/Contact anchors and existing not-found paths) passed at widths360/768/1280/1440. Each locale passed two-question answer/Skip, submission locking, English final rendering, restart/intake preservation, HTML429, contact email-app fallback and footer links. Keyboard language selection/refresh persistence passed; known static catalog gaps on rendered pages: none. English mobile interview screenshot inspected without clipping. Earlier development-server runs were interrupted by hot reload/timing-sensitive assertions; the final built-site run used an explicitly held mocked response for deterministic busy-state checks and passed all locales. No live API or contact delivery was exercised.

Git: work based on clean `main` at `03daf99`, synchronized with origin/main. M3 changes intentionally remain uncommitted/unpushed for review; no remote/deployment changes. Generated dist asset replacement is intentional under the existing tracking policy.

Exact next action: review M3 diff, then prepare an isolated Preview with a separate Redis REST store, verify atomic reservation/expiry, configure both exact WAF rules and stable origin, enable M3 in Preview only, and deliberately run the two synthetic workflows in [M3 manual validation](docs/AUDIT_BACKEND.md#m3-dynamic-diagnostic-interview). Record real turns, per-call/cumulative latency, safe token usage, total usage, question usefulness, schema/architecture quality, WAF and browser evidence. Do not release M3 to Production or start M4 before that review.


## M3 Hobby rate-limit patch (2026-09-14)

This supersedes the earlier two-WAF-rule requirement. Owner reports the Hobby deployment permits one custom rate-limit rule. **Existing `rate-limit-audit-analysis`: POST `/api/audit/analyze`, 3 requests / 600 seconds / IP, 429 remains unchanged.** POST `/api/audit/interview` now has a mandatory distributed Redis fixed-window limiter: **18 requests / 600 seconds / IP**, using the existing M3 REST store and credentials. No new dependency or environment variable.

One atomic Lua EVAL starts expiry on the first accepted request; rejected requests neither increment nor extend the window. Independent IP digests have counters shared across Vercel instances. Limiting precedes JSON/schema processing, interview-state access and provider creation. Blocked requests return 429/Retry-After with the existing frontend message; no interview-state mutation or model call. Redis failures return generic 503, never bypass. Trust only single valid `x-vercel-forwarded-for` when platform-provided `VERCEL=1`; no fallback headers. IPv6 canonicalized; no raw IP logs. Local dev adapter without trusted ingress fails closed.

Changed: server/audit/interview-store.js, handler.js, interview.test.js; added interview-rate-limit.test.js; updated docs/AUDIT_BACKEND.md, README protection wording and this handoff. Frontend, prompts, result schema, existing WAF and Production configuration untouched. No paid calls, commit/push or M4 work.

Validation: relevant 21 tests PASS; full 51 tests PASS. New cases cover 1-18 allowed,19 blocked, independent IPs, fixed-window reset, concurrent handlers, no state/provider access on block, Redis failure and header spoofing rejection. Production build PASS (existing browser-data/Zod warnings); routing validation PASS; git diff --check PASS; secret-pattern scan PASS. .env.local remains ignored/untracked; values were not inspected. No actual Redis or paid provider calls were made.

Exact Preview next action: deploy/redeploy this patch with existing Preview Redis credentials, stable origin and enable flags; retain the current analyze WAF unchanged, no interview WAF rule. Run the documented 19-request invalid-input probe in a fresh window (400 for 1-18,429 for 19, no Astra invocation), verify reset after 600 seconds, then explicitly run the two synthetic M3 workflows. Actual Redis/Vercel enforcement and live interview validation remain PENDING. Production remains unchanged; M4 not started.



## M3 Preview closure (2026-09-14)

M3 Preview validation: **COMPLETE / PASS**, based on owner-reported live evidence. This supersedes earlier pending Preview snapshots. M3 Production activation: **PENDING**, not authorized by this closure. M4 remains unstarted.

Stable Preview origin: `https://bimcode-solutions-git-preview-m3-interview-bimc-ode-solutions.vercel.app`. The same-origin text/plain probe returned415, proving the origin check passed and content-type validation was reached. Previous ORIGIN_NOT_ALLOWED is resolved; the evidence does not establish whether the original deployment mismatch was whitespace or another configuration issue. Temporary origin-value/length/equality logging is removed. Configured AUDIT_ALLOWED_ORIGIN is trimmed; exact origin equality, missing-Origin rejection and existing Sec-Fetch-Site protection remain unchanged.

**Ambiguous workflow PASS:** "A team manually checks Revit piping models for disconnected elements and tagging problems." Synthetic context: Revit2025, Mechanical, weekly, one occurrence, one hour/person, two participants, host model only, approved equipment endpoints may intentionally remain open, ISSUE-MEP tagging views, report-only/no automated edits. Interview returned200 and asked three material non-repeated questions: connector defects/intentional exceptions; tagging defect definition; host versus linked models. Answers were accepted across turns. Final analyze returned200 and rendered successfully. The four-question limit was respected; deterministic Revit API/rules-first architecture and unresolved implementation unknowns were retained.

**Detailed workflow PASS:** Revit2025 host-model piping in ISSUE-MEP; approved QA_EndCondition instance values Equipment/FuturePhase exempt intentional open endpoints; visible pipes require tags; linked models excluded; read-only element-ID report; BIM lead review/no automated edits; about5,000 pipes; worksharing; interactive pyRevit in valid API context. These supplied constraints led to **zero clarification questions** and a successfully rendered final assessment, as intended. Full test input remains in the manual procedure in docs/AUDIT_BACKEND.md.

No live latency or token measurements were supplied for these runs; none are invented. Redis-backed multi-turn state worked in the reported workflow. A separate live19th-request rejection/600-second reset result was not supplied and is not claimed. Existing protections remain: analyze Vercel WAF3/600/IP, interview Redis18/600/IP with fail-closed behavior. No secret values were inspected, copied or logged during closure.

Production steps still pending: obtain a separate release/activation authorization; verify the intended release includes this cleaned Preview commit; provision/verify an isolated Production Redis REST store; privately configure its AUDIT_STATE_REDIS_REST_URL/TOKEN and exact canonical AUDIT_ALLOWED_ORIGIN=https://www.bimcodesolutions.com; retain the existing server key/model and analyze enablement, and leave AUDIT_INTERVIEW_ENABLED disabled until the coordinated M3 release. Verify existing analyze WAF3/600/IP remains unchanged and the Redis limiter's deployed rejection/reset behavior. Then, only under Production authorization, merge/release to main, enable the interview in Production and redeploy together; perform a no-model origin/limiter probe and explicitly authorized synthetic smoke test, record safe usage/quality and confirm secret isolation. Until then do not deploy the M3 frontend to Production, change its environment, or alter the existing Production one-shot analyze behavior.

Closure checks: all 59 offline tests PASS; production build PASS (existing browser-data/Zod warnings); routing validation PASS; git diff --check PASS; secret-pattern scan PASS. .env.local remains ignored/untracked, verified without reading values. Runtime review found no temporary origin diagnostics, hard-coded Preview hostname, credentials or test fixtures. Exact closure files: server/audit/handler.js, server/audit/origin.test.js, PROJECT_STATE.md and docs/AUDIT_BACKEND.md. Closure is committed/pushed only to preview/m3-interview; no main merge or Production activation is performed.


## M3 Production activation readiness (2026-09-14)

Repository integration: validated Preview commit `fddf5c9b13b64362d89e500a826af07c0d242b8f` fast-forwarded into main from `2725693`. No history rewrite, conflict, business/UI change or M4 work. The owner has authorized this integration and main push. This supersedes the earlier Preview-only release restriction. **Production environment configuration, redeployment and live smoke validation remain PENDING.** A Git-triggered deployment is not evidence of activation; the M3 UI needs its configured backend and can be unavailable until manual setup/redeployment completes. No Vercel environment or WAF settings were changed by Codex.

Use a **separate Production Upstash-compatible Redis REST database**, not the Preview database. This isolates transient workflow data and per-IP counters (both environments use the same key namespace). No new dependency is needed. Privately create or verify these variables with scope **Production only**:

| Variable | Required Production value |
| --- | --- |
| AUDIT_STATE_REDIS_REST_URL | Separate Production database HTTPS REST root URL |
| AUDIT_STATE_REDIS_REST_TOKEN | Its read/write REST token, not a read-only token |
| AUDIT_ALLOWED_ORIGIN | https://www.bimcodesolutions.com |
| OPENAI_API_KEY | Authorized server-side OpenAI project key |
| OPENAI_MODEL | gpt-6-astra |
| AUDIT_ANALYSIS_ENABLED | true |
| AUDIT_INTERVIEW_ENABLED | true |

Do not prefix server variables with VITE_. Integration-injected Redis variables are not automatically read: map credentials privately to the exact AUDIT_STATE_REDIS_REST_* names. Do not copy Preview origin settings. VERCEL=1 is platform-provided, not a manual bypass setting. Never report secret values. Keep Preview settings separate.

Manual redeploy sequence: open the linked Vercel project; Settings -> Environment Variables; create/update all seven Production-scoped variables and save. Verify the existing analyze WAF remains exact POST /api/audit/analyze, Fixed Window, 3 requests/600 seconds/IP, action429. Do not modify/remove it or add a second rule. In Deployments select the main deployment containing the final readiness commit, choose Redeploy, verify the target is Production, and redeploy after variables are saved. Wait for Ready, confirm the deployed Git SHA and the canonical www domain, then use https://www.bimcodesolutions.com/audit. Do not select the Preview deployment by mistake. No local command is necessary after main is pushed. Redis interview protection remains mandatory18/600/IP across instances; origin trimming/exact comparison, missing-Origin and fetch-metadata checks, secret isolation and30-minute state remain intact.

Production verification, after configuration:

1. From the canonical site's DevTools, POST /api/audit/interview with Content-Type:text/plain and any nonsensitive text. Expect415: origin passed without any Redis/OpenAI call.
2. In a fresh600-second IP window, POST JSON {} to /api/audit/interview nineteen times from that site. Expect400 INVALID_INPUT for1-18,429 RATE_LIMITED for19 and a Retry-After header. No interview state or model call is created; a Vercel Function invocation itself is expected. Wait600 seconds and verify another invalid request returns400. Use a new window before the workflow test. Do not delete keys or disable limits to reset this probe.
3. **Paid smoke test requires explicit authorization after Production configuration.** Then submit one synthetic intake: title Piping QA; description "A team manually checks Revit piping models for disconnected elements and tagging problems." Mechanical, Revit2025, weekly, one occurrence, one hour/person, two participants; synthetic contact fields only. Review -> Analyze. Expect focused questions (Preview asked three, but exact wording/count is not guaranteed); answer with intentional approved equipment endpoints, ISSUE-MEP tagging views, host model only, report-only/no edits. Verify no duplicates, at most four questions, accepted answers, final POST /api/audit/analyze200 and rendered structured assessment. Preserve deterministic API/rules-first architecture and unresolved unknowns.
4. Inspect browser requests/responses and built assets for absence of server credentials; do not copy values into reports. Review safe usage logs for model, token counts and timing. Confirm Production Redis holds expiring session state and isolated rate counters; keep workflow content out of diagnostic reports.
5. Confirm the existing analyze WAF's Production scope and3/600/IP configuration in Firewall. If enforcement verification is needed, in a fresh WAF window send four JSON {} requests to analyze: allowed requests fail input validation400 without model calls, the fourth should be429 at WAF. Confirm firewall counters and absence of a normal function/model invocation for the WAF-blocked request. Do not perform this probe before a smoke test without waiting for reset, since it uses the same WAF allowance.
6. Record the deployed commit, Production environment, origin probe, Redis rejection/reset, WAF evidence, final200, model usage/latency, quality and secret-isolation result. Mark M3 Production COMPLETE only after actual validation. M4 remains unstarted.

Validation on integrated main: all 59 offline tests PASS; production build PASS with existing browser-data/Zod warnings; routing normalization/API exclusion PASS; git diff --check PASS; secret-pattern scan PASS. .env.local is ignored/untracked; contents were not inspected. Runtime scan found no Preview-only hostname, temporary origin diagnostics or test fixture imports. The readiness commit changes only these two operations documents; merged code is exactly the validated Preview implementation. No paid or other live Production calls were performed by Codex. Remaining blockers are manual Production Redis/variable setup, redeployment, actual limiter/WAF verification and separately authorized paid smoke validation.


## Shared Redis environment isolation (2026-09-14)

Owner will temporarily share the Upstash database due to the free-tier database limit. Code change required: prior keys had no environment/host namespace. All store keys now use validated server-side VERCEL_ENV (production, preview, development); missing/invalid environment on Vercel fails closed. Non-Vercel local storage defaults to development. No request Host is trusted and no new variable or dependency is introduced; VERCEL_ENV is platform-provided.

Before: session and completed assessment/cache `bimcode:audit:m3:<sessionId>`; limiter `bimcode:audit:m3:rate:interview:<sha256(canonicalIP)>`.
After: session and completed assessment/cache `bimcode:audit:m3:<environment>:<sessionId>`; limiter `bimcode:audit:m3:<environment>:rate:interview:<sha256(canonicalIP)>`.

Completed results live inside the session record; there is no separate unnamespaced cache. Preview and Production now isolate identical session IDs and IP counters. Session TTL remains1800 seconds, fixed limiter window600 seconds/18 requests; Lua atomicity and external API behavior unchanged. No fallback reads/writes of old keys. On rollout active old interviews need restart; old sessions expire within30 minutes, old counters within10 minutes, and new namespaced limiter allowances start fresh. Deploy this patch to both environments before relying on shared-database isolation. All Preview deployments in this project still share the preview namespace. This prevents key collisions, not credential-level access isolation or shared capacity exhaustion.

Validation:61 offline tests PASS, including shared-transport identical-session/cached-result isolation, independent Preview/Production IP allowances, and fail-closed missing environment. No environment values changed, deployment performed, live calls, commit or push. Production activation still pending. This temporary shared-database arrangement supersedes the separate-database prerequisite for activation; a separate database remains preferable when available.


## Shared Redis Preview release (2026-09-14)

The four-file isolation patch was transferred unchanged from main's working tree to preview/m3-interview. Preview was fast-forwarded to the existing main documentation commit50bd329 first; main itself remains unchanged. Implementation/test contents were compared against the transfer snapshot and match exactly. No deployment settings, Redis credentials or environment variables changed. No paid calls.

Release checks:61 offline tests PASS; extra mocked development namespace checks PASS (implicit local development and explicit development); production build PASS (existing warnings); routing validation PASS; git diff --check PASS; secret-pattern scan PASS. .env.local remains ignored/untracked. Confirmed preview/production key isolation, deployed missing/invalid VERCEL_ENV fails closed,1800-second session TTL,18/600/IP limiter and unchanged atomic Lua operations.

Preview verification after the branch push: wait for the Preview deployment of this release commit to become Ready and confirm its SHA and Preview environment (not Production). Do not edit Vercel variables. On the stable Preview origin, send a same-origin text/plain interview probe and expect415. In a fresh600-second window, send nineteen JSON{} interview requests: expect400 for1-18 and429 for19, with no model calls. Inspect only the matching counter key/TTL in Upstash: `bimcode:audit:m3:preview:rate:interview:<IP-hash>`, TTL at most600; confirm these requests do not create/update production-prefixed counters. Verify reset after expiry. Session/cache isolation is already offline-tested with identical IDs; at the next separately authorized live Preview interview, verify its key is `bimcode:audit:m3:preview:<sessionId>`, TTL at most1800, and completed result remains in that same key. Do not run a paid workflow merely for this release. Old sessions need restart and old unnamespaced keys expire naturally. Do not claim Production deployment isolation until this patch is separately released there; main merge remains pending.


## Public business email update (2026-09-20)

Website contact address is now emin@bimcodesolutions.com in ContactSection, Footer/mailto, submission-error helper copy, and en/nl/de/bs translations. The mailto fallback uses the new recipient and explicitly offers direct email if the email app does not open. Configured VITE_CONTACT_FORM_ENDPOINT POST behavior and all infrastructure remain unchanged. README contained no explicit website email requiring an edit. Production build PASS with existing dependency warnings; source/generated-site scan found no obsolete public address. Changes remain uncommitted for review/deployment.


## Business location and social links (2026-09-20)

Contact and Footer now display the exact address "Visoko, Skopljaka bb IGM 2, Bosnia and Herzegovina", linked to the owner-supplied Google Maps destination with target=_blank and rel=noopener noreferrer. Shared address/link constants are in src/data/business-location.js. Coordinates are not displayed. Primary email remains emin@bimcodesolutions.com. Instagram was removed from active social configuration, icon rendering/imports and current social expectations; LinkedIn, X and XING remain. Earlier roadmap and milestone records above retain historical platform references and do not configure current website links. No contact submission or infrastructure behavior changed.
