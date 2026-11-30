# AI Audit consultation handoff

After a validated assessment, **Request a Consultation About This Assessment** opens a review on `/audit`. The visitor can edit the intake details, select individual assessment sections, remove anything optional and add a message. Checking the authorization box enables **Send consultation request**. Any edit or selection change clears authorization.

## Ownership and lifetime

| Owner | Data and responsibility |
| --- | --- |
| `AuditPage.jsx` | Owns the intake and the normalized submission used for the assessment. The general contact link still opens `/?inquiry=audit#contact`. |
| `interview-client.js` and `AuditAnalysis.jsx` | Run the existing interview and final assessment. The client retains at most four accepted question/answer pairs in memory. Explicit skips and unacknowledged answers are excluded. Retries reuse the existing audit requests. Only a schema-validated final result exposes the consultation CTA. |
| `ConsultationHandoff.jsx` | Creates a separate draft when the visitor opens the form. Selected sections become editable text. Cancel discards all review edits. Editing the intake, restarting the interview, leaving the route or reloading discards the handoff. Restoring a page from the browser's back/forward cache clears an unsent review. A successful send clears the draft and displays confirmation. |
| `consultation-handoff.js` and `features/contact/inquiry.js` | Validate the selected fields, serialize the reviewed inquiry and submit it using the public contact endpoint. The handoff performs no model or Redis operation. |

## Handoff contract v1

The in-memory contract has a strict numeric `schemaVersion` of `1`. Text limits below count UTF-16 code units, the same unit as HTML `maxlength`. The final encoded JSON, including envelope fields and escaping, is limited to **32,768 UTF-8 bytes**. Visitors can shorten an oversized request and try again.

| Field | Initial value | Maximum length |
| --- | --- | ---: |
| `contact.fullName`, `contact.email` | Intake name and work email. Both required. Email uses the intake format check. | 120 / 254 |
| `contact.company`, `contact.role` | Intake values, both removable | 160 / 120 |
| `workflow.summary` | Intake title and description, separated by a blank line. Required and editable. | 4,500 |
| `workflow.currentProblem`, `workflow.desiredOutcome` | Intake pain point and desired outcome, both removable | 1,000 each |
| `interviewContext` | Opt-in accepted questions and answers | 9,500 |
| `technicalAssessment.feasibility` | Opt-in level, score and rationale | 1,600 |
| `technicalAssessment.opportunities` | Opt-in tasks, approaches, technologies and confidence | 7,000 |
| `technicalAssessment.recommendations` | Opt-in technical architecture and recommended approach | 5,000 |
| `technicalAssessment.risksAndUnknowns` | Opt-in risks, mitigations and unresolved requirements | 7,000 |
| `additionalMessage` | Empty | 2,000 |

All five optional sections start excluded. A section is offered when its source contains material, so a zero-question interview has no clarification option. Checking an option reveals its exact suggested text. Clearing an option removes that text from the outgoing request. The interface follows the selected site language. Original workflow text, model output and visitor edits keep their language.

### Formspree submission

The existing `VITE_CONTACT_FORM_ENDPOINT` receives one JSON POST per authorized attempt. Its eight string fields remain `inquiryType`, `intent`, `fullName`, `email`, `company`, `workflowToAutomate`, `timestamp` and `source`. The audit intent is `audit` and the inquiry type is `BIM Automation Audit`. The message begins with `AI Audit consultation (v1)` and contains the reviewed workflow, nonempty role/problem/outcome, included sections and additional message under readable headings. Blank optional sections have no heading. Timestamp and website source use the manual form's existing format.

Opening, editing and authorizing a review produce no contact request. Send takes an immediate in-memory lock, disables duplicate submits and waits up to 20 seconds. The handoff accepts an HTTP 204 or a successful HTTP response with a JSON acknowledgment object free of reported errors. An HTTP error, invalid acknowledgment, network interruption, redirect or timeout shows a delivery warning. Edits stay in the form and a retry requires fresh authorization. After acknowledgment, that assessment view cannot send again. A lost acknowledgment can follow actual receipt. Cross-tab deduplication and mailbox delivery confirmation are outside this browser contract. This JSON submission uses the existing [Formspree AJAX interface](https://help.formspree.io/articles/building-your-form/submit-forms-with-javascript-ajax/).

### Privacy boundaries

Drafts and authorization live in React memory. The handoff writes no browser storage, URL parameters, history state, console messages or analytics properties. Session IDs, request IDs, credentials, the raw assessment and unselected material are excluded from the contact payload. Fetch omits credentials and the HTTP referrer. The visitor controls any identifying text left in editable fields. An explicitly submitted inquiry is then subject to handling by the configured contact service and recipient.

If the endpoint is absent, the review displays a visitor-initiated `mailto:emin@bimcodesolutions.com` link with an empty subject and body. Online authorization and sending are disabled. The independent homepage contact form retains its own prefilled email fallback for manually entered inquiries.

## Preview acceptance

1. In Vercel **Deployments**, select **Preview**, branch `release/m4-website` and the exact release SHA. Wait for **Ready**. Copy that deployment's HTTPS `.vercel.app` origin. The configured-send cases exercise the endpoint compiled into that Preview.
2. In a checkout of the same SHA run `npm ci`. For an installed Microsoft Edge, use the PowerShell commands below. For bundled Chromium, run `npx playwright install chromium` once and omit the channel setting.

   ```powershell
   $env:HANDOFF_BROWSER_CHANNEL = 'msedge'
   $env:HANDOFF_PREVIEW_URL = 'https://<selected-preview-deployment>.vercel.app'
   npm run test:handoff:browser
   Remove-Item Env:HANDOFF_PREVIEW_URL
   ```

3. If the opened browser asks for Vercel Preview access, sign in there. The runner waits up to three minutes and uses the same temporary browser session. Once the audit page appears the tests start automatically. They use the deployed frontend assets, intercept both audit routes and the configured Formspree form POST, and block any unexpected POST. All workflows and contact details are synthetic.
4. Expect five passing Preview scenarios. The one-question case reviews, edits, opts in and out, validates the email, blocks a double submit, preserves the draft after an intercepted failure and confirms a deliberate retry. The zero-question case exercises all four languages, light/dark themes, mobile and desktop layouts, cancellation and draft disposal. A separate case rejects HTML and error acknowledgments, then accepts a 204. A malformed assessment exposes only the manual path. A standalone homepage inquiry keeps the existing contact format.
5. Run `npm run test:handoff:browser` again with `HANDOFF_PREVIEW_URL` unset for all six offline scenarios, including a separate build with no contact endpoint. That configuration cannot be swapped in a deployed bundle. If the selected Preview itself reports online sending unavailable, record the configured-send gate as pending. Record the SHA, environment and test results. A mocked success verifies the deployed UI and request construction. Real Formspree acceptance and email delivery require a separately authorized submission.

## Combined release Preview

1. **Analytics.** Open the release deployment and complete Vercel sign-in. In a new tab in the same browser, open DevTools Network, enable **Preserve log** and load `/?utm_source=release-probe#contact` on that deployment. Expect one successful `GET /_vercel/insights/script.js` and one successful `POST /_vercel/insights/view`. In the view body, `o` is the origin plus `/`, and `dp` is `/`. The HTTP `Referer` is origin-only. Visit Solutions, then AI Audit through the header. Expect one further view for each pathname and a single script in the document. Switching language or theme, editing a field or using a homepage anchor adds no view. Open the footer disclosure in English, Dutch, German and Bosnian. In Vercel Analytics select **Preview**, the release hostname and the visit time to check ingestion.
2. **Consultation.** Run the authenticated Playwright procedure above on the same release SHA. It intercepts both Audit endpoints and the Formspree submission. It checks the actual browser SDK command queue for a single `/audit` pageview across interview, editing, opt-in, consent, failure and retry. Its tests use a local analytics script response so their visits do not enter the Vercel dashboard.
3. **Exact-origin gate.** The immutable deployment URL works for both preceding checks. The live Audit API compares the browser's `Origin` with the single configured `AUDIT_ALLOWED_ORIGIN`. The M3 acceptance record names a different branch's stable origin. Authenticating to Vercel grants deployment access but does not change the application's allowed origin. For an optional zero-model check on the release origin, run this in its signed-in browser console:

   ```js
   (await fetch("/api/audit/interview", {
     method: "POST",
     headers: { "Content-Type": "text/plain" },
     body: "origin-probe",
   })).status
   ```

   A handler response of `415 UNSUPPORTED_MEDIA_TYPE` confirms the exact-origin and fetch-metadata gates passed before content validation. A handler response of `403 ORIGIN_NOT_ALLOWED` records an origin mismatch. A protection sign-in response or a service-unavailable response leaves the origin result undetermined. The probe supplies no workflow and stops before the interview store and provider. The intercepted UI tests do not verify the live origin gate.
4. If live origin validation on this release is required after a mismatch, the owner can separately authorize a **Preview override scoped only to `release/m4-website`**. Copy the stable branch origin from the release deployment's Domains, give `AUDIT_ALLOWED_ORIGIN` that exact HTTPS origin without a trailing slash, redeploy the same SHA to Preview and repeat the probe **from the stable branch origin**. Keep global Preview values, Production values and the existing M3 alias intact. [Vercel branch-specific variables](https://vercel.com/docs/environment-variables#preview-environment-variables) and [deployment URLs](https://vercel.com/docs/deployments/generated-urls)
5. Record the release SHA, paths, status codes, locales and pass/fail results. Retain only sanitized evidence. Combined Preview acceptance, a hosting arrangement suitable for the commercial site and explicit owner authorization precede a Production merge. Real email delivery or a paid model smoke test requires separate approval.
