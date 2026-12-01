// The historical unrestricted assessment smoke path is retired.
import { qualificationDecision } from "../server/audit/gateway.js";
import { toModelWorkflow } from "../server/audit/provider.js";
import { validInput } from "../server/audit/fixtures.js";

const [option, runId, ...extra] = process.argv.slice(2);
if (option !== "--qualification" || !runId || extra.length) {
  console.error(
    "Live CLI inference is disabled by default. See docs/AUDIT_GATEWAY_QUALIFICATION.md.",
  );
  process.exitCode = 1;
} else {
  try {
    const response = await qualificationDecision(
      process.env,
      runId,
      toModelWorkflow(validInput()),
      {
        evidence: (record) =>
          console.info(
            JSON.stringify({ event: "qualification_usage", ...record }),
          ),
      },
    );
    console.info(
      JSON.stringify({
        event: "qualification_decision_schema_passed",
        status: response.result.status,
      }),
    );
  } catch {
    console.error(
      "Qualification stopped. Preserve the isolated receipts and review the runbook before any further action.",
    );
    process.exitCode = 1;
  }
}
