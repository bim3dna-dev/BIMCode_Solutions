# Audit inference gateway and M4.3D qualification

**Current verdict, December 1, 2026.** M4.3C is qualified locally on `feature/m4-api-budget`. The website funding pool has no activation from this milestone. Hosted Upstash behavior, the funded OpenAI contract and Vercel function packaging still require separate evidence. The procedures below require explicit owner authorization for each live phase.

## Call inventory

| Caller | Path to the gateway | Maximum generation work |
| --- | --- | --- |
| `POST /api/audit/interview` | Feature, exact Origin, fetch metadata, Redis IP limiter, validated intake/answer and session CAS, then first or later decision | Four decisions per interview. The fourth answer can advance deterministically. |
| `POST /api/audit/analyze` with an interview ID | Existing analyze WAF and application checks, ready session CAS, counted final request, conversion of its held receipt | One assessment. A completed session returns its existing cached result until expiry with zero budget or provider requests. |
| `POST /api/audit/analyze` with legacy intake | Only when interviewing is disabled. Same analyze ingress, complete intake validation, separate direct admission | One assessment. Identical normalized intake and contact coalesce for a rolling day across UTC midnight. Unresolved dispatches stay fenced. Duplicate legacy POSTs receive a controlled error. There is no shared result cache between legacy callers. |
| Local HTTP adapter | Forwards to the two real handlers. The website gateway requires a trusted Vercel Preview or Production execution context. | Ordinary development has zero inference permission. |
| `scripts/check-audit-live.js` | Dedicated operator qualification context, scratch ledger, one-shot marker and the same gateway | One synthetic first decision per authorized run. Ordinary website credentials and the historical bare command cannot enable it. |
| Tests and Redis-only operator drill | Intercepted SDK transport or Redis operations on scratch records | Zero live inference. |

The only generation site is `sdk.responses.create` in `server/audit/gateway.js`. The same client owns `responses.inputTokens.count`. The provider module builds requests and formats safe usage. SDK retries are zero, HTTP redirects are rejected and the SDK logger is off. The executable-source regression checks for secondary SDK clients, generation methods, raw HTTP and alternate CLI paths. Anyone holding a funded key outside this checkout, including an immutable old deployment, remains an independent caller.

## Budget and trust boundaries

The website gateway requires `VERCEL=1`, `VERCEL_ENV=preview|production`, the existing feature, Redis and OpenAI settings, and these server-only inputs. Cached and deterministic work does not construct a gateway. Existing Origin, fetch-metadata, 18/600/IP interview and 3/600/IP analyze controls still apply.

| Setting | Meaning |
| --- | --- |
| `AUDIT_BUDGET_MODE` | Only `enforce` permits a website inference attempt. Missing, invalid or `pause` closes it. Ledger pause takes precedence. |
| `AUDIT_BUDGET_GENERATION`, `AUDIT_BUDGET_PILOT_ID`, `AUDIT_BUDGET_POLICY_VERSION` | Expected private ledger binding. Both deployments must agree on the shared pool identity. |
| `AUDIT_BUDGET_HMAC_KEY` | A stable, privately provisioned, canonical Base64 encoding of 32 random bytes. Operation identity also includes the trusted environment, generation and pilot. Preserve custody through receipt retention. |
| `OPENAI_MODEL`, `OPENAI_BASE_URL`, `OPENAI_PROJECT_ID` | The qualified model defaults to `gpt-6-astra`. Only the global base URL is allowed. A project-scoped key and explicit matching project ID are required operationally for funded cutover. |

Serving workers read neither the ignored owner policy nor the off-Redis bootstrap file. The privately verified B policy retains all approved daily and monthly call, token and micro-USD caps, a fixed seven-day pilot, shared and per-environment estimated lifetime limits, bounded active final holds, zero website development allowance and 45-day terminal receipt retention. Operator initialization uses verified opening balances. The two permanent, same-slot website ledger keys and existing environment-isolated M3 keys are listed in the [ledger contract](AUDIT_BUDGET_LEDGER.md).

1. Validate server-controlled operation kind, context, ordinal and expiry. Build the strict, text-only Structured Output request from the original Audit instructions, model-facing workflow and compact answers. Contact information is excluded from count and generation. The direct deduplication HMAC uses normalized contact and workflow in memory. Redis financial receipts contain opaque identities, counts, bindings and estimates.
2. Check the active ledger, then count the full model input, including instructions, framing, history and exact schema. The immutable generation JSON also pins model, tier, cache policy, output cap and storage. The dispatch fingerprint covers this wire JSON, count, operation identity and price card. Oversized input fails before admission. Customer text is never truncated.
3. Reserve first decision and final capacity together, one later decision, one direct assessment, or convert the existing final hold. A fresh nonce-matched atomic claim records `DISPATCHED` before exactly one SDK send. A lost reply, lookup or duplicate grants zero dispatch authority.
4. Pass the original response envelope to settlement before validating refusal, completion, JSON or the application result. Only an acknowledged settlement with qualified accounting can return useful output. The integer micro-USD estimate belongs to the receipt's original price card and dispatch periods. Provider billing records remain the authority for actual charges.

## Qualified model and failure handling

The standard global `gpt-6-astra` request specifies `service_tier: "default"`, `store: false`, low reasoning and verbosity, strict JSON Schema and `prompt_cache_options: { mode: "implicit", ttl: "30m" }`. The SDK is pinned at 7.15.0. OpenAI documents this setting as a cache-write class with a minimum retention interval. It does not promise deletion at 30 minutes. The qualified short-context rates per million tokens are $10 ordinary input, $1 cache read, $12.50 for 30-minute writes, $25 for 12-hour writes and $50 output. Reasoning is included in output once. [Model pricing](https://developers.openai.com/api/docs/models/gpt-6-astra) · [Prompt caching and write breakdowns](https://developers.openai.com/api/docs/guides/prompt-caching)

OpenAI documents the legacy maximum-retention field separately from the priced write TTL. A returned `prompt_cache_retention: "24h"` can coexist with 30-minute writes. The gateway checks the returned cache options and usage-duration buckets for pricing and pauses on an unexpected write class. The operator report distinguishes a confirmed 30-minute policy from an omitted response field. [Responses API reference](https://developers.openai.com/api/reference/resources/responses/methods/create)

| Operation | Input cap | Output cap | Estimated reservation |
| --- | ---: | ---: | ---: |
| Decision | 8,000 | 600 | $0.13 |
| Assessment | 12,000 | 4,000 | $0.35 |
| First decision plus future final hold | 20,000 | 4,600 | $0.48 |
| Four decisions and one assessment | 44,000 | 6,400 | $0.87 |

Each attempted generation needs one authenticated input count. The normal five-call workflow makes up to five counts and five generation requests. Repeated submissions rejected after counting can add free count traffic. Origin, validation, session CAS, the IP limits and a read-only ledger preflight protect that path. OpenAI describes the count endpoint as free. It still costs latency and provider resources. [Token counting](https://developers.openai.com/api/docs/guides/token-counting) · [OpenAI token-count FAQ](https://help.openai.com/en/articles/4936856-understanding-and-counting-tokens)

| Condition | User and financial outcome |
| --- | --- |
| Invalid binding, missing/corrupt/paused ledger, count failure, input over cap, insufficient time before admission | Controlled unavailability. No generation. A known pre-reservation failure restores the prior interview state for a deliberate retry. |
| Later decision exceeds a financial ceiling while its final remains held | Preserve accepted answers and skipped unknowns. The session becomes ready. Finalization requires a fresh full count and a successful final conversion and claim. Receipt storage exhaustion, corruption and ambiguous Redis outcomes take the error path. |
| Lost admission or claim reply, worker death, SDK timeout, provider error | Never replay inference from a lookup. An ambiguous admission may leave a floating reservation. A dispatched receipt remains fully charged. A surviving worker attempts an uncertainty fence. A dead worker may leave `DISPATCHED` without an incident flag, consuming capacity until investigation. |
| Refusal, incomplete status or invalid output with credible usage | Settle the billed usage, return the existing controlled error and prevent a second generation. |
| Missing/malformed usage, unqualified model/tier or cache duration, count drift or overrun | Retain the reservation or higher known exposure, or settle the full measured overrun. A known 12-hour write is priced as such. Unknown write detail under the qualified contract earns no unsupported discount. Pause admissions, withhold the result and reconcile against provider evidence. An unknown tariff cannot yield a reliable invoice estimate. |
| Failed settlement or session-cache write | Attempt to fence uncertain accounting. A terminal receipt stays terminal after a lost acknowledgment. A result may be unavailable after a successful charge. Never regenerate it to repair the cache. |

Session CAS and the ledger are two atomic operations. A session enters `working` before financial admission. Only an explicitly known pre-reservation failure restores the old turn. Working or failed state fences ambiguous attempts. Restart uses a new session subject to the same shared limits. Browser cancellation conveys no refund or proof the provider stopped. Session expiry is fixed at 30 minutes. Undispatched expired holds are released by bounded reaping or a successful new admission. Dispatched exposure survives session expiry and UTC rollover. All financial mutations serialize their result and snapshot before the one final Redis write.

The app deadline is 53 seconds from HTTP entry inside the 60-second function. The interview browser times out at 55 seconds. Individual counts are bounded at 5 seconds, decisions at 15 seconds and assessments at 45 seconds, shortened by elapsed work and session expiry. A 10-second closing allowance covers settlement, an optional uncertainty write and session CAS. The normal financial path uses four REST round trips per generation. A full workflow uses 20 ledger scripts plus M3 storage/limiter traffic. At normal population, five read-only preflights use five inner Redis commands apiece and fifteen mutations use six apiece. Hosted command accounting, quota and full-snapshot latency require measurement.

## M4.3D runbook for a separately authorized operator

### 1. Establish the boundary

Use the reviewed commit from a private operator checkout. Record commit, UTC time, operator approval, intended phases and budgets. Use the existing database's authoritative write endpoint. Verify scoped qualification credentials and ACLs where available. The scratch adapter admits only the shipped Lua and rewrites both declared keys to `bimcode:audit:qualification:{<run UUID>}:v1:ledger` and its `:bootstrap` witness. Only the provider probe also sets `bimcode:audit:qualification:{<run UUID>}:v1:provider-attempt` with `NX`. No database-wide scan, reset, flush, restore or interview/rate key edit is part of this drill.

In a private PowerShell process, supply `AUDIT_QUALIFICATION_REDIS_URL` and `AUDIT_QUALIFICATION_REDIS_TOKEN` from a secure operator source. Set `AUDIT_QUALIFICATION_OWNER_DIR` to an existing absolute, access-controlled, durable directory outside the repository. Each run creates a fresh UUID subdirectory exclusively. Retain it and its bootstrap witness. Use these lines for each separately authorized run. Time windows must be positive and at most 15 minutes.

```powershell
$run = [guid]::NewGuid().ToString()
$env:AUDIT_QUALIFICATION_CONFIRM = $run
$env:AUDIT_QUALIFICATION_UNTIL = [DateTimeOffset]::UtcNow.AddMinutes(10).ToString('o')
```

### 2. Qualify Upstash using zero OpenAI requests

Capture the Upstash command/quota baseline, primary region, eviction setting, persistence/failover configuration and any concurrent traffic. Reserve up to **24 outer REST commands per scratch command invocation** and the corresponding in-script operations. Allow sufficient existing free quota before starting. The helper reports actual REST counts, maximum latency and summed latency per command. Compare them to dated dashboard deltas and account for other users of the shared database.

1. With a fresh run ID, execute `node scripts/qualify-budget-store.js race $run`. Four independent clients compete for one reservation, then for one dispatch. Require one admitted, three denied, one acknowledged grant, three duplicates and one idempotent synthetic settlement. Require one settled receipt, a paused pool, the current UTC period and plausible Redis TIME. The shipped script exercises `PTTL`, `GET`, `SET`, `MSET`, JSON encoding and checksum operations on the scratch records.
2. Repeat the three PowerShell setup lines with a **new UUID**. Execute `node scripts/qualify-budget-store.js lost-ack $run`. The helper deliberately discards the successful claim acknowledgment after the write. Require zero grants delivered, one indeterminate reply, three duplicates, a later authoritative lookup of `DISPATCHED` and one synthetic settlement. Both drills end paused. Stop immediately on any other result.
3. Save sanitized command counts, UTC periods, durations, quota deltas and the two run identifiers privately. Identify write authority and how to fence funded credentials across failover or restores. A colocated witness detects missing keys. A complete, older, internally valid snapshot can restore both keys and erase acknowledged grants. A single-region successful race cannot prove failover durability. Keep website funding closed without independent evidence or a qualified external recovery fence. Before public activation, separately measure worst-case latency and memory at the configured receipt population on scratch capacity. These small drills do not establish that performance bound.

### 3. Qualify at most one funded synthetic decision

Obtain separate authorization for exactly **one authenticated count and one generation**, zero retries. The provider exposure is at most **8,000 input and 600 output tokens, estimated $0.13** under the qualified contract. The scratch ledger reserves $0.48 including its $0.35 undispatched final hold. This CLI has no final or legacy operation. The application estimate and provider hard-limit enforcement can differ from the eventual invoice.

1. In OpenAI Platform, select the dedicated, unused qualification project. In **Project settings → Limits → Spend → Edit spend limit**, verify the approved monthly limit and **Enforce a hard limit** switch. Check applicable organization limits, current usage, project billing attribution, authorized model, permissions and any other project callers. Record private redacted evidence. A spend alert alone permits continued traffic. If the required control or approved ceiling cannot be verified, stop. Hard limits can have a small propagation overage. [OpenAI spend controls](https://developers.openai.com/api/docs/guides/spend-limits)
2. Use a dedicated project credential limited to the count and Responses operations as supported. Supply `AUDIT_QUALIFICATION_OPENAI_KEY`, `AUDIT_QUALIFICATION_PROJECT_ID` and a private 32-byte Base64 `AUDIT_QUALIFICATION_HMAC_KEY`. Use no existing website key. Generate a **third fresh UUID** with the three PowerShell lines above. All operator variables are local to this private shell.
3. Execute `node scripts/qualify-budget-store.js prepare-provider $run`, then `node scripts/qualify-budget-store.js inspect $run`. Require an active, incident-free **scratch** pool with zero fixed/floating exposure, zero Production and Preview allowances, and exactly two slots under the shared/development caps of 24,600 tokens and 480,000 micro-USD. Preparation alone makes zero OpenAI requests.
4. Execute **once** `npm run test:live -- --qualification $run`. The independent permanent attempt marker is consumed before counting. Capture only schema verdict, counted and actual token totals, safe model and tier confirmation, cached/write-duration token counts, accounting verdict, estimated micro-USD and stage timings. Require counted input equal to observed input, model `gpt-6-astra`, returned default tier, consistent counts, zero 12-hour writes, acknowledged settlement and at least five seconds of remaining application deadline. Require explicit cache fields to claim that specific aspect qualified. Zero writes confirm only this observed request. Missing fields, no exercised cache write, or untested final-request parity must remain documented gaps. Do not issue a second request to fill them.
5. Execute `node scripts/qualify-budget-store.js inspect $run`. Require one `SETTLED` decision and one `HELD` final, with totals matching the observed evidence. Compare the dedicated project's eventual usage and actual billing privately. Retain the provisional status while billing is pending. Close the test with `node scripts/qualify-budget-store.js pause $run`. After 30 minutes and a fresh separately authorized time window for this **same UUID**, run `node scripts/qualify-budget-store.js reap $run` and `inspect` again. Only the undispatched final can be released. Preserve attempt markers, witnesses and unresolved receipts. Retain terminal receipts for the approved retention and protect the evidence outside Redis.

On any ambiguous network reply, timeout, count mismatch, wrong tier/cache class, overrun, budget incident, exhausted allowance, missing evidence or unexpected traffic, **stop before another provider attempt**. Use `inspect` and `pause` on the same scratch UUID, keep any dispatched exposure, and compare authoritative provider usage before manual resolution. Never substitute the Redis-only drill's fabricated usage for a funded settlement. Remove temporary secrets from the shell and retire dedicated access under owner control. Preserve sanitized evidence and keep keys, raw HTTP headers, prompts, responses and customer information out of logs and source control.

### 4. Separate website activation and rollback

M4.3D qualification cannot open the website pool. A later owner-approved cutover requires hosted durability/quota evidence, actual returned count/tier/cache/billing evidence, Vercel packaging of `budget-ledger.lua`, Preview deadline evidence for assessments, a durable independent witness and verified outstanding/opening balances. Drain older deployments and external key users, fence their credentials, then limit a dedicated website project credential to the guarded release. Confirm all aliases, the existing WAF and owner kill switch before admitting grants under the approved policy. Existing Production mailbox delivery acceptance remains separate.

To roll back, pause the shared ledger and close the deployment gate, preserve pending receipts and allow settlement, then reconcile the provider project. Fence funded credentials before restoring any database or deploying older code. Resume only against a verified current snapshot and owner-authorized binding. Missing state, unresolved accounting or a possible unfenced restore keeps funded operation closed.
