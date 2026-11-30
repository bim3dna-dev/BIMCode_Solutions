export const contactEmail = "emin@bimcodesolutions.com";

const intentLabels = {
  audit: "BIM Automation Audit",
  tool: "Custom Tool Development",
  retainer: "Automation Retainer",
};

export function buildInquiryPayload({
  intent,
  fullName,
  email,
  company,
  message,
}) {
  return {
    inquiryType: intentLabels[intent] || intent,
    intent,
    fullName,
    email,
    company,
    workflowToAutomate: message,
    timestamp: new Date().toISOString(),
    source: "BIMCode Solutions website",
  };
}

export function buildManualMailto(payload) {
  const subject = `BIMCode Solutions inquiry: ${payload.inquiryType}`;
  const body = [
    `Inquiry type: ${payload.inquiryType}`,
    `Full name: ${payload.fullName}`,
    `Email: ${payload.email}`,
    `Company / team: ${payload.company || "Not provided"}`,
    `Timestamp: ${payload.timestamp}`,
    `Source: ${payload.source}`,
    "",
    "Workflow to automate:",
    payload.workflowToAutomate,
  ].join("\n");
  return `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export async function postInquiry(endpoint, payload, options = {}) {
  const response = await fetch(endpoint, {
    ...options,
    method: "POST",
    headers: { "Content-Type": "application/json", ...options.headers },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error("Inquiry delivery could not be confirmed.");
  return response;
}
