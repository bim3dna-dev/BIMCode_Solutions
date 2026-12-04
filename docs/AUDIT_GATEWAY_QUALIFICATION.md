# Audit inference gateway and M4.3D qualification

**Current verdict, December 4, 2026.** M4.3C passed offline gateway qualification and M4.3D.1 passed both hosted Redis drills. M4.3D.2 passed one live synthetic decision, including count parity, schema validation and settlement. Redis cleanup released the undispatched final hold and confirmed the pool remains paused. Both Audit functions passed local Vercel packaging checks. Preview verification, provider billing reconciliation and hosted failover durability remain open. [Function packaging](#local-vercel-function-packaging) · [December 4 provider evidence](#december-4-live-provider-qualification) · [Observed cleanup](#december-4-redis-only-cleanup) · [December 3 authentication result](#d2-live-provider-attempt) · [Hosted Redis evidence](#hosted-redis-evidence)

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

Use the reviewed commit from a private operator checkout. Record commit, UTC time, operator approval, intended phases and budgets. Use the existing database's authoritative write endpoint. Verify scoped qualification credentials and ACLs where available. The scratch adapter admits only the shipped Lua and rewrites both declared keys to `bimcode:audit:qualification:{<run UUID>}:v1:ledger` and its `:bootstrap` witness. The Redis drill helper also permits one final `GET` of that exact scratch ledger to measure its value and verify its checksum. The separate provider procedure uses a third `:provider-attempt` key. The Redis-only drills use two keys per UUID.

In a private PowerShell process, supply `AUDIT_QUALIFICATION_REDIS_URL` and `AUDIT_QUALIFICATION_REDIS_TOKEN` from a secure operator source. Set `AUDIT_QUALIFICATION_OWNER_DIR` to an existing absolute, access-controlled, durable directory outside the repository. Each run creates a fresh UUID subdirectory exclusively. Retain it and its bootstrap witness. Use these lines for each separately authorized run. Time windows must be positive and at most 15 minutes.

```powershell
$run = [guid]::NewGuid().ToString()
$env:AUDIT_QUALIFICATION_CONFIRM = $run
$env:AUDIT_QUALIFICATION_UNTIL = [DateTimeOffset]::UtcNow.AddMinutes(10).ToString('o')
```

### 2. Qualify Upstash using zero OpenAI requests

**Target recorded December 3, 2026.** The owner designated `bimcode-audit-shared`, Free tier on AWS `us-east-1`, as the replacement for `bimcode-audit-preview/dear-drum`, which appeared inactive/deleted. The Windows host matched the imported REST origin to `https://adequate-satyr-99171.upstash.io` before sending requests. Backup restoration remains unverified. The owner reports that the hosted funding ledger has never been activated.

Capture the Upstash command/quota baseline, primary region, eviction setting, persistence/failover configuration and any concurrent traffic. Reserve up to **24 outer REST commands per scratch command invocation** and the corresponding in-script operations. Allow sufficient existing free quota before starting. The helper reports actual REST counts, maximum latency and summed latency per command. Compare them to dated dashboard deltas and account for other users of the shared database.

1. With a fresh run ID, execute `node scripts/qualify-budget-store.js race $run`. Four independent clients compete for one reservation, then for one dispatch. Require one admitted, three denied, one acknowledged grant, three duplicate claims and one idempotent synthetic settlement. All charged periods must agree, floating balances must be zero and the isolated pool must end paused with one settled receipt. Expect 16 ledger operations and one size read.
2. Repeat the three PowerShell setup lines with a **new UUID**. Execute `node scripts/qualify-budget-store.js lost-ack $run`. The helper drops the successful reservation, dispatch and settlement replies after receiving each from Redis. Require one reserved operation among four lookups, a duplicate reservation on replay, zero dispatch grants delivered, a fully booked dispatched receipt, a duplicate settlement on replay and identical final checksums from two inspections. Expect 23 ledger operations and one size read. Stop on any unexpected result.
3. Save sanitized command counts, UTC periods, durations, quota deltas and the two run identifiers privately. Identify write authority and how to fence funded credentials across failover or restores. A colocated witness detects missing keys. A complete, older, internally valid snapshot can restore both keys and erase acknowledged grants. A single-region successful race cannot prove failover durability. Keep website funding closed without independent evidence or a qualified external recovery fence. Before public activation, separately measure worst-case latency and memory at the configured receipt population on scratch capacity. These small drills do not establish that performance bound.

### Hosted Redis evidence

**PASS on December 3, 2026, from 12:54:24 to 12:54:30 UTC.** The Windows host decrypted the owner handoff privately, set the qualification variables and launched the helper from the same PowerShell process. Both ten-minute authorization windows were fresh. All 41 HTTPS POSTs returned HTTP 200 with usable Redis results. The shipped ledger Lua exercised `EVAL`, `TIME`, `PTTL`, `GET`, `MSET`, `SET`, `cjson` and `redis.sha1hex`. Redis inspection times matched the host's UTC observation intervals. [Upstash REST contract](https://upstash.com/docs/redis/features/restapi)

| Hosted drill and scratch UUID | Ledger scripts + size read | Helper elapsed | Longest REST request | Sum of REST durations | Redis inspection time (UTC) |
| --- | ---: | ---: | ---: | ---: | --- |
| Race · `cecf940e-d711-45b0-85ce-c11aac0a5204` | 16 + 1 | 2,149 ms | 440 ms | 3,255 ms | 12:54:26 |
| Lost acknowledgments · `25b328b3-fed1-4845-883c-7dced08924c5` | 23 + 1 | 2,581 ms | 327 ms | 4,112 ms | 12:54:29 |

- **Race.** One of four admissions reserved the last available slot. Exactly one claim delivered a dispatch grant and three returned duplicate. The grant matched the subsequently inspected dispatched receipt. One settlement applied and its replay returned duplicate.
- **Lost acknowledgments.** Each of the three injected losses followed a successful server reply. Four candidate lookups found one `RESERVED` receipt. Replaying that reservation returned duplicate. Four claims yielded one indeterminate reply and three duplicates, delivering zero grants. Before reconciliation the ledger retained one call, 16,000 tokens and 350,000 estimated micro-USD. Replaying the settlement after its lost reply returned duplicate. Two final inspections reported the same checksum and balances.
- **Final accounting.** Each scratch pool ended paused with one `SETTLED` receipt, one synthetic call, 500 tokens and 5,000 estimated micro-USD recorded in the dispatch day, month and pilot. Production and Preview allocations, active holds and floating balances were zero. The fake usage exercised ledger settlement. Actual OpenAI requests and charges from these drills were zero.
- **Storage and commands.** The final read of each sealed ledger matched the inspected checksum and measured 2,775 value bytes. Each verified manifest was 64 bytes. Four scratch keys therefore accounted for 5,678 value bytes and 324 key-name bytes, or **6,002 logical bytes** including names. Allocator, persistence and replica overhead were outside this measurement. The largest serialized REST request was 22,246 bytes. The observed paths imply 82 and 117 inner Redis commands respectively, in addition to the measured 17 and 24 outer commands. A provider-billed command delta was unavailable. Summed durations include overlapping requests.
- **Dashboard evidence.** The owner reported Free tier limits of 10,000 commands/s, 10 MB per request, 100 MB per record, 250 MB of data and 10 GB monthly bandwidth. Upstash publishes a nominal 500,000 monthly commands for Free. Remaining account quota, current free storage, concurrent traffic and actual billed usage were unobserved. [Upstash plan limits](https://upstash.com/pricing/redis)
- **Isolation and retention.** The helper checked both rewritten scratch keys on every script and limited its final read to the same scratch ledger. The drills addressed zero application, interview or rate-limit keys. The host saved each bootstrap witness and `hosted-redis-evidence.json` in its fresh UUID owner directory. It verified deletion of the temporary CLIXML handoff after both passes. Both paused scratch ledgers and witnesses remain for the receipt lifecycle. Earlier owner records were preserved.
- **Coverage boundary.** The receipts demonstrate ordinary acknowledged writes and deliberate client-side loss of replies. Upstash documents asynchronous leader-to-replica propagation. Failover, eviction, restore behavior, full-population latency and loss of an acknowledged grant across a restored snapshot remain unqualified. Protect funded credentials and reconcile independent evidence before recovery or activation. [Upstash consistency](https://upstash.com/docs/redis/features/consistency)

### 3. Qualify at most one funded synthetic decision

Obtain separate authorization for exactly **one authenticated count and one generation**, zero retries. The provider exposure is at most **8,000 input and 600 output tokens, estimated $0.13** under the qualified contract. The scratch ledger reserves $0.48 including its $0.35 undispatched final hold. This CLI has no final or legacy operation. The application estimate and provider hard-limit enforcement can differ from the eventual invoice.

1. In OpenAI Platform, select the dedicated, unused qualification project. In **Project settings → Limits → Spend → Edit spend limit**, verify the approved monthly limit and **Enforce a hard limit** switch. Check applicable organization limits, current usage, project billing attribution, authorized model, permissions and any other project callers. Record private redacted evidence. A spend alert alone permits continued traffic. If the required control or approved ceiling cannot be verified, stop. Hard limits can have a small propagation overage. [OpenAI spend controls](https://developers.openai.com/api/docs/guides/spend-limits)
2. Use a dedicated project credential limited to the count and Responses operations as supported. Supply `AUDIT_QUALIFICATION_OPENAI_KEY`, `AUDIT_QUALIFICATION_PROJECT_ID` and a private 32-byte Base64 `AUDIT_QUALIFICATION_HMAC_KEY`. Use no existing website key. Generate a **third fresh UUID** with the three PowerShell lines above. All operator variables are local to this private shell.
3. Execute `node scripts/qualify-budget-store.js prepare-provider $run`, then `node scripts/qualify-budget-store.js inspect $run`. Require an active, incident-free **scratch** pool with zero fixed/floating exposure, zero Production and Preview allowances, and exactly two slots under the shared/development caps of 24,600 tokens and 480,000 micro-USD. Preparation alone makes zero OpenAI requests.
4. Execute **once** `npm run test:live -- --qualification $run`. The independent permanent attempt marker is consumed before counting. Capture only schema verdict, counted and actual token totals, safe model and tier confirmation, cached/write-duration token counts, accounting verdict, estimated micro-USD and stage timings. Require counted input equal to observed input, model `gpt-6-astra`, returned default tier, consistent counts, zero 12-hour writes, acknowledged settlement and at least five seconds of remaining application deadline. Require explicit cache fields to claim that specific aspect qualified. Zero writes confirm only this observed request. Missing fields, no exercised cache write, or untested final-request parity must remain documented gaps. Do not issue a second request to fill them.
5. Execute `node scripts/qualify-budget-store.js inspect $run`. Require one `SETTLED` decision and one `HELD` final, with totals matching the observed evidence. Compare the dedicated project's eventual usage and actual billing privately. Retain the provisional status while billing is pending. Close the test with `node scripts/qualify-budget-store.js pause $run`. After 30 minutes and a fresh separately authorized time window for this **same UUID**, run `node scripts/qualify-budget-store.js reap $run` and `inspect` again. Only the undispatched final can be released. Preserve attempt markers, witnesses and unresolved receipts. Retain terminal receipts for the approved retention and protect the evidence outside Redis.

On any ambiguous network reply, timeout, count mismatch, wrong tier/cache class, overrun, budget incident, exhausted allowance, missing evidence or unexpected traffic, **stop before another provider attempt**. Use `inspect` and `pause` on the same scratch UUID, keep any dispatched exposure, and compare authoritative provider usage before manual resolution. Never substitute the Redis-only drill's fabricated usage for a funded settlement. Remove temporary secrets from the shell and retire dedicated access under owner control. Preserve sanitized evidence and keep keys, raw HTTP headers, prompts, responses and customer information out of logs and source control.

#### D.2 Windows handoff and preflight

**December 3 preflight at `4e919ea` — BLOCKED.** All six qualification inputs were absent from the Windows host process and the user/machine settings. Both D.1 private evidence records were present. A filename search of the owner directory and common Windows document, download and screenshot folders found no matching D.2 handoff or account evidence. The desktop connector reported a missing native pipe (Windows error 2). The dedicated-project key assignment, saved $1 project hard limit and current Redis capacity readings remain unverified. Actual totals were zero hosted Redis requests, zero Responses counts and zero generations. No UUID, attempt marker, reservation or final hold was created. There is no expiry to reap. Provider billing was not inspected.

The offline contract check used the CLI's synthetic first-decision fixture, the global endpoint, `gpt-6-astra`, explicit default tier, implicit 30-minute cache, strict decision schema, `store: false` and zero SDK retries. The local count stub received the model, instructions, input, reasoning and text/schema settings from the frozen generation request. At 8,000 input and 600 output tokens the price card reserves exactly 130,000 micro-USD. An 8,001-token stub count was rejected. The one-shot regression passed on loopback Redis with intercepted SDK HTTP. Live count parity, serving tier, cache/usage, latency, schema, settlement and provider billing all await an actual attempt. [Published model prices](https://developers.openai.com/api/docs/models/gpt-6-astra)

Before creating a run, save or identify dated redacted evidence outside the checkout:

- In the dedicated project's **Limits → Spend → Edit spend limit**, verify the saved monthly limit is **$1** with **Enforce a hard limit** enabled. In the same project verify the key assignment, model and Responses permissions, available spend and absence of unrelated callers. Keep the key secret. An owner-supplied observation should identify which settings the owner actually saw. [OpenAI spend controls](https://developers.openai.com/api/docs/guides/spend-limits)
- For `bimcode-audit-shared`, record current monthly commands used or remaining and current data size or free storage. The D.1 figures are plan ceilings. The ordinary success path through post-expiry inspection takes **13 outer Redis commands** (3 prepare, 1 opening inspection, 5 one-shot gateway, 1 closing inspection, 1 pause, 1 reap, 1 final inspection). Twelve are Lua scripts with at most six inner Redis calls each. A failed settlement can add an uncertainty write. Allow headroom for concurrent database users. The three new key names plus their values fit within **524,648 logical bytes** at the ledger's maximum serialized size, before database overhead. [Upstash usage metrics](https://upstash.com/docs/redis/howto/metrics-and-charts)

For a fresh handoff, use private Windows PowerShell under the same Windows account as the runner. Select `BIMCode-M43D2-Qualification` and copy its Project ID from Settings. At the key prompt, paste the complete active project secret from its original private copy. The masked key and tracking ID on the API Keys details screen cannot reconstruct it. If the full secret is unavailable, the owner must provision a replacement in that project and verify its own key-level controls. The block writes only the temporary handoff. Windows encrypts its three SecureString fields for this user and machine.

```powershell
$ErrorActionPreference = 'Stop'
$ownerDir = Join-Path $env:LOCALAPPDATA 'BIMCode\AuditQualification'
$handoffPath = Join-Path $env:LOCALAPPDATA 'BIMCode-M43D2-handoff.clixml'
if (!(Test-Path -LiteralPath $ownerDir -PathType Container)) { throw 'Existing owner directory missing' }
if (Test-Path -LiteralPath $handoffPath) { throw 'D.2 handoff already exists' }

$projectId = (Read-Host 'Dedicated OpenAI qualification project ID').Trim()
if (!$projectId) { throw 'Project ID missing' }
$openaiKey = Read-Host 'Paste the complete raw secret for that project (masked input)' -AsSecureString
$redisToken = Read-Host 'bimcode-audit-shared REST write token' -AsSecureString
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$hmac = $null
try {
    if (!$redisToken.Length) { throw 'Redis credential is empty' }
    $candidate = [Net.NetworkCredential]::new('qualification', $openaiKey).Password
    if ($candidate -cnotmatch '\Ask-proj-[A-Za-z0-9_-]+\z') { throw 'Paste the raw project secret from its private source' }
    $candidate = $null
    $rng.GetBytes($bytes)
    $hmac = ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
    [pscustomobject]@{
        AUDIT_QUALIFICATION_PROJECT_ID  = $projectId
        AUDIT_QUALIFICATION_OPENAI_KEY  = $openaiKey
        AUDIT_QUALIFICATION_HMAC_KEY    = $hmac
        AUDIT_QUALIFICATION_REDIS_URL   = 'https://adequate-satyr-99171.upstash.io'
        AUDIT_QUALIFICATION_REDIS_TOKEN = $redisToken
        AUDIT_QUALIFICATION_OWNER_DIR   = $ownerDir
    } | Export-Clixml -LiteralPath $handoffPath -NoClobber
} finally {
    $candidate = $null
    [Array]::Clear($bytes, 0, $bytes.Length)
    $rng.Dispose()
    $openaiKey.Dispose()
    $redisToken.Dispose()
    if ($null -ne $hmac) { $hmac.Dispose() }
}
```

Supply redacted account evidence separately. The runner assigns `Import-Clixml -LiteralPath $handoffPath` to a variable and privately extracts each SecureString with `[Net.NetworkCredential]::new('qualification', $secure).Password`. It sets the six qualification variables in that same PowerShell process and checks the Project ID, masked key suffix, Redis origin and owner directory. The SDK adds the authentication scheme. Supply only the raw key. Use `$env:OPENAI_CUSTOM_HEADERS = $null` to clear inherited SDK headers in that private process.

Creating the handoff is offline preparation. After fresh explicit authorization, the runner starts the existing preparation, inspection and one-shot CLI as children of the process that imported the handoff, using a new scratch UUID, owner record and time window. Remove the temporary handoff when the credentials are no longer needed. Preserve the earlier consumed UUID and its evidence.

#### D.2 hosted opening inspection

**December 3 at `f233e54`.** The same-account Windows host decrypted the handoff, matched the exact project ID and masked secret suffix against the key's Project metadata, and verified the Redis origin, owner directory and canonical 32-byte HMAC. The owner explicitly accepted the active key's $1 monthly cap and All key-level permissions for this one run. Its dashboard showed $0.00 used, last used Never and enforcement status Inactive. OpenAI uses Inactive while a configured limit is not currently blocking traffic. The screenshot establishes a key-level control only. [OpenAI spend controls](https://developers.openai.com/api/docs/guides/spend-limits)

The owner's Upstash readings were 240/500,000 commands, 6 KB/250 MB storage and 839 KB/10 GB bandwidth. The 499,760 remaining monthly commands and reported storage accommodate the bounded operation. Concurrent traffic and provider-billed Redis command deltas were not measured.

| Stage on scratch UUID `674b024d-ef22-4f05-9c1f-193b784b3f54` | Observed result |
| --- | --- |
| Preparation, starting 15:55:23 UTC | Three successful REST requests. Shared and development caps were two slots, 24,600 tokens and 480,000 estimated micro-USD. Production and Preview caps were zero. |
| Opening and closing inspection | Each used one REST request and received HTTP 200. Both CLI inspections exited unsuccessfully. The provider CLI was never invoked. |
| Pause and exact-key read | One pause request and one read of the sealed ledger verified the pool paused at 15:55:28 UTC, incident false, zero receipts. The private bootstrap witness and evidence file were retained. |
| Read-only diagnosis, 15:56:42 UTC | One additional inspection returned the correct nonce and `inspected`. Upstash encoded the zero-receipt state counts as `[]`. The unmodified adapter returned `indeterminate`. An offline replay that changed only this field to `{}` passed. Fixed and floating totals were zero. |

Up to this first stop the runner sent eight hosted scratch commands, zero OpenAI counts and zero generations. The pool had no attempt marker, reservation, hold or settlement. The handoff was retained for the unused allowance. The diagnostic replay provided no authority to dispatch.

#### D.2 live provider attempt

The owner authorized an inspection adapter correction, targeted tests and continuation of the **same** UUID and unused allowance. At local commit `54d09fb660d8e97ff4495fe05fba71aefe803baa`, the adapter normalizes `states: []` to an empty map only for a numeric receipt count of zero. The regression checks that a nonempty array, a nonzero or string count, missing/null state counts and an invalid sibling field still fail closed. All 61 ledger and gateway tests passed on disposable Redis with intercepted provider traffic, with zero skips. Server type checking passed.

At 16:02 UTC on December 3 the normal CLI inspected the paused pool successfully. The operator resumed it once within its original window, then the normal opening inspection confirmed an active, incident-free pool with empty state counts and zero balances. The existing one-shot CLI used the synthetic first-decision fixture through the qualified gateway. A process-local observer forwarded the SDK requests, counted them and captured only allowlisted response metadata.

| Provider and ledger evidence | Actual result |
| --- | --- |
| Token count | One `POST /v1/responses/input_tokens`, HTTP 401 `invalid_api_key`, 935 ms to response headers. No token count returned. |
| Generation | Zero `POST /v1/responses` requests, zero retries. The one-shot CLI took 3,849 ms including startup, the marker, Redis preflight and the failed count. |
| Contract and usage | Configured global `gpt-6-astra`, default tier, implicit 30-minute cache, 8,000 input and 600 output caps, SDK retries zero. No model, serving tier, input/output/cache/reasoning usage, schema result, generation latency or count comparison was returned. |
| Application accounting | The decision ceiling was 130,000 micro-USD. Count rejection preceded admission. No reservation, final hold, dispatch receipt or settlement was created. Fixed and floating balances were each zero calls, zero tokens and zero estimated micro-USD. |
| Cleanup | Post-attempt inspection found zero receipts. The sealed scratch read confirmed the pause at **16:02:34 UTC**, incident false. The bootstrap witness, consumed attempt marker and private evidence were retained. The temporary provider handoff was removed. No expiry or reap command is pending. |
| Provider billing | The owner's $0.00 dashboard reading predates the attempt. Post-attempt provider billing remains unverified. |

The resumed sequence used eight scratch REST commands within the same UUID, bringing the total for both phases to sixteen. The first count consumed the authorized attempt even though authentication failed. The returned error does not identify why the presented secret was invalid. Securely verify the complete active credential associated with the project before seeking fresh authorization for another count. Preserve this UUID's consumed marker. Verification of provider usage, schema, settlement, count parity and billing awaits separate evidence.

#### D.2 offline authentication diagnosis

**The live 401 establishes that OpenAI rejected the presented credential. Its cause remains unresolved.** The handoff was removed after the attempt. The Project ID and masked suffix matched the key-details screenshot, but those fields cannot establish the original secret's complete contents or validity.

The owner separately confirmed an **enforced $1 monthly limit on the project `BIMCode-M43D2-Qualification` itself**. The previously matched screenshot documents a **$1 monthly cap on the individual key** and $0.00 of pre-attempt key spend. The project-level confirmation is the owner's observation. The screenshot and the run-specific approval concern the key-level control.

| Offline check | Observed result |
| --- | --- |
| Windows handoff and npm inheritance | The documented block exported synthetic SecureStrings to a disposable CLIXML file. Same-account import and `[Net.NetworkCredential]::new('qualification', $secure).Password` recovered the original bytes. The parent replaced stale qualification values before launching the real npm CLI. The synthetic Redis credential stayed on its separate intercepted path. |
| SDK 7.15.0 count and generation | At the fetch boundary, both synthetic POSTs used the original test secret with exactly one SDK-added Bearer prefix, the dedicated project header and no organization header. Their destinations were the global `/v1/responses/input_tokens` and `/v1/responses` endpoints on `api.openai.com`. Stale ordinary API key, admin key, base URL, model, project and organization settings did not override the qualification settings. An absent dedicated key failed before the attempt marker. |
| Defects reproduced before correction | The qualification entry point accepted quoted, whitespace-containing, Markdown-wrapped, assignment, already-prefixed, masked and tracking-ID inputs. The SDK could also override authentication and tenant headers via the process's `OPENAI_CUSTOM_HEADERS`. The recorded live runner removed inherited `OPENAI_*` settings before launching npm. There is no evidence that either defect caused that 401. |
| Correction and regression | The qualification entry point rejects invalid raw project-key syntax or nonblank SDK custom headers before any Redis or provider operation. The handoff creation block gives an immediate copy-format error. A correctly shaped value still needs provider authentication. Two focused gateway tests passed. The four passing Windows CLI scenarios covered valid input, a simulated count 401, a missing dedicated key with an ambient key present, and a custom-header override. The simulated 401 produced no retry, generation or reservation. |

All HTTP responses in the Windows replay came from local test doubles. No hosted Redis or OpenAI request was made. The consumed UUID, its paused scratch pool and its owner evidence remain untouched. For one fresh retry, recreate only the private handoff using the PowerShell block and supply current key metadata if the credential changed. A new UUID, owner record and short execution window are created only after fresh explicit authorization for at most one count and one decision within the $0.13 estimate. [Windows handoff block](#d2-windows-handoff-and-preflight)

#### December 4 live provider qualification

**PASS for the authorized synthetic decision** on `feature/m4-api-budget`, commit `39fec85e5b2b27251eccdf16aa19af7b76fd7470`. From 08:49:01 to 08:49:16 UTC the Windows runner used fresh scratch UUID `0254652a-dbd9-44ab-8d4d-6b11f631e445`. It matched the decrypted handoff to the dedicated Project ID and the masked key suffix from the owner's dashboard, verified the shared Redis origin and used the existing one-shot CLI. The owner confirmed the project-level $1 enforced monthly limit. The separate key-level $1 cap comes from the key dashboard. The latest available Redis headroom readings were the owner's December 3 readings.

| Hosted observation | Result |
| --- | --- |
| Opening inspection | Active, incident-free pool, no receipts, zero fixed and floating balances. Preview and Production allowances were zero. |
| Count and admission | One `POST /v1/responses/input_tokens`, HTTP 200 in 1,820 ms to headers. The full counted request was 507 input tokens against the 8,000 cap. Admission and claim took 352 ms. The decision reserved 130,000 micro-USD with a 600-token output cap. |
| Generation and schema | One `POST /v1/responses`, HTTP 200 in 5,046 ms to headers, 5,051 ms over the gateway provider stage. The completed response returned `gpt-6-astra`, default serving tier, and a schema-valid `needs_clarification` decision. Zero retries. |
| Usage and cache | 507 input matched the count, 61 output, 568 total, zero cached input and zero reasoning tokens. The response confirmed implicit 30-minute caching and explicitly reported zero cache writes for both 30 minutes and 12 hours. This sample exercised neither cache-write pricing nor final-assessment count parity. |
| Settlement | Acknowledged in 286 ms with 44,900 ms of deadline headroom. The settled decision booked one call, 568 tokens and 8,120 estimated micro-USD ($0.008120) on the qualified price card. Actual provider billing reconciliation is pending. |
| Closing state | The sealed read verified the pause at 08:49:15 UTC with no incident. One decision was `SETTLED` and one undispatched final was `HELD` for one slot, 16,000 tokens and 350,000 estimated micro-USD. The run used 12 scratch REST requests including the closing read. |

The host saved the evidence and bootstrap witness in this run's private owner directory, retained the consumed attempt marker and removed the temporary handoff. The earlier failed run and both D.1 scratch records remain separate.

#### December 4 Redis-only cleanup

The final hold was created at 08:49:08 UTC and expired at **2026-12-04 09:19:08 UTC (10:19:08 Sarajevo)**. The Windows runner confirmed expiry and started the separately authorized cleanup at 09:19:29 UTC. It executed these commands once on the same paused UUID.

```powershell
$run = '0254652a-dbd9-44ab-8d4d-6b11f631e445'
$env:AUDIT_QUALIFICATION_CONFIRM = $run
$env:AUDIT_QUALIFICATION_UNTIL = [DateTimeOffset]::UtcNow.AddMinutes(10).ToString('o')
node scripts/qualify-budget-store.js reap $run
if ($LASTEXITCODE -ne 0) { throw 'Reap was not acknowledged. Preserve the receipts.' }
node scripts/qualify-budget-store.js inspect $run
```

**Verified at 09:19:32 UTC on the Redis clock.** Reap acknowledged one release. Inspection reported one `RELEASED` receipt and one `SETTLED` receipt. The pre-cleanup owner record identified the only held receipt as the $0.35 undispatched final. Floating balances fell from one slot, 16,000 tokens and 350,000 estimated micro-USD to zero in all three fields. The decision retained one fixed call, 568 tokens and 8,120 estimated micro-USD ($0.008120). The pool remained paused with its incident flag clear.

Each command used one Redis REST request and returned HTTP 200. Cleanup made zero OpenAI requests. The runner saved the result separately in the UUID's private owner directory and removed the temporary Redis-only handoff. The earlier scratch pool and its consumed marker were untouched. No hold cleanup remains for this UUID. Actual provider billing reconciliation is pending.

### Local Vercel function packaging

**Build and configuration inspection, December 4.** A disposable checkout of `df9f1e53362756d34193673b072ed874fd7cf395` built successfully with the repository's Vite configuration and `vercel.json`. The checkout had no linked Vercel settings. The local Preview build used synthetic Vite project metadata, Node 24.x and empty Preview variables. The native Windows CLI encountered a builder-cache symlink permission error. The official JavaScript CLI 68.6.0 completed `build --standalone` with `@vercel/node` 36.0.0 and emitted Build Output API v3 artifacts.

| Route | Generated directory under `.vercel/output/functions/` | Manifest handler | Manifest duration |
| --- | --- | --- | --- |
| `/api/audit/interview` | `api/audit/interview.func` | `api/audit/interview.js` | 60 s |
| `/api/audit/analyze` | `api/audit/analyze.func` | `api/audit/analyze.js` | 60 s |

Each `.vc-config.json` specifies `nodejs24.x`. Each function contains its own `server/audit/budget-ledger.lua`. The manifests agree with the repository's 60-second setting. The handler starts a 53-second deadline at request entry and passes it to the gateway, leaving a configured 7-second margin. Hosted timeout enforcement and assessment latency still require Preview evidence.

**Packaged execution.** Each function directory was copied outside the disposable checkout and its manifest handler loaded in a fresh Node process with filesystem read permission limited to that directory. Neither copy contained filesystem links. Reads from the real checkout and archived build source were denied. A synthetic interview start and a synthetic ready-session assessment each read the Lua file once and reached the budget preflight. In both intercepted Redis `EVAL` commands the script bytes matched the packaged file and the local build input (SHA-256 `8c381c6a277f6c3d68e964efa5a06021986625aaff9d0f259861b628fb7528c9`). With Windows archive line endings normalized to LF, the digest also matched the committed blob.

The test transport returned an unavailable ledger at preflight and both routes returned the expected HTTP 503. In separate fresh processes, temporarily withholding the packaged Lua produced `ENOENT` and zero budget preflights on each route. No packaging fix was required. All application transports were intercepted, with zero hosted Redis or OpenAI requests.

**Remaining Preview check.** On a separately authorized Preview build of this revision, compare its actual Node runtime, handler and 60-second duration for each route, verify the Lua is present and readable in both deployed functions, and measure assessment deadline headroom under the hosted runtime. Provider billing reconciliation remains pending until the cost export is available.

### 4. Separate website activation and rollback

M4.3D qualification cannot open the website pool. A later owner-approved cutover requires hosted durability/quota evidence, actual returned count/tier/cache/billing evidence, confirmation of the local Lua packaging result on Preview, Preview deadline evidence for assessments, a durable independent witness and verified outstanding/opening balances. Drain older deployments and external key users, fence their credentials, then limit a dedicated website project credential to the guarded release. Confirm all aliases, the existing WAF and owner kill switch before admitting grants under the approved policy. Existing Production mailbox delivery acceptance remains separate.

To roll back, pause the shared ledger and close the deployment gate, preserve pending receipts and allow settlement, then reconcile the provider project. Fence funded credentials before restoring any database or deploying older code. Resume only against a verified current snapshot and owner-authorized binding. Missing state, unresolved accounting or a possible unfenced restore keeps funded operation closed.
