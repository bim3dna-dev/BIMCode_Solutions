import { z } from "zod";
import { auditInputSchema } from "../../../shared/audit-input.js";
import { textLimits } from "../../../shared/audit-options.js";
import { buildInquiryPayload } from "../contact/inquiry.js";

export const maxInquiryBytes = 32 * 1024;
export const limits = {
  fullName: textLimits.name,
  email: textLimits.email,
  company: textLimits.company,
  role: textLimits.role,
  summary: 4500,
  currentProblem: textLimits.painPoint,
  desiredOutcome: textLimits.desiredOutcome,
  interviewContext: 9500,
  feasibility: 1600,
  opportunities: 7000,
  recommendations: 5000,
  risksAndUnknowns: 7000,
  additionalMessage: 2000,
};

export const sectionLabels = {
  interviewContext: "Clarification answers",
  feasibility: "Automation feasibility",
  opportunities: "Automation opportunities",
  recommendations: "Technical recommendations",
  risksAndUnknowns: "Risks and unresolved requirements",
};
const text = (field) => z.string().max(limits[field]).trim();
const contactFields = auditInputSchema.shape.contact.shape;
const handoffSchema = z.strictObject({
  schemaVersion: z.literal(1),
  contact: z.strictObject({
    fullName: contactFields.name,
    email: contactFields.email,
    company: text("company"),
    role: text("role"),
  }),
  workflow: z.strictObject({
    summary: text("summary").min(1),
    currentProblem: text("currentProblem"),
    desiredOutcome: text("desiredOutcome"),
  }),
  interviewContext: text("interviewContext").optional(),
  technicalAssessment: z.strictObject({
    feasibility: text("feasibility").optional(),
    opportunities: text("opportunities").optional(),
    recommendations: text("recommendations").optional(),
    risksAndUnknowns: text("risksAndUnknowns").optional(),
  }),
  additionalMessage: text("additionalMessage"),
});

export function createConsultationDraft({ contact, workflow }) {
  return {
    schemaVersion: 1,
    contact: {
      fullName: contact.name,
      email: contact.email,
      company: contact.company,
      role: contact.role,
    },
    workflow: {
      summary: [workflow.title, workflow.description].join("\n\n"),
      currentProblem: workflow.painPoint,
      desiredOutcome: workflow.desiredOutcome,
    },
    technicalAssessment: {},
    additionalMessage: "",
  };
}

// These suggestions are only copied into an editable field when its box is checked.
export function sectionSuggestions(result, answers, t) {
  const { level, score, rationale } = result.automationFeasibility;
  const architecture = result.technicalArchitecture;
  return {
    interviewContext: answers
      .map(({ question, answer }) => [question, answer].join("\n"))
      .join("\n\n"),
    feasibility: `${level} · ${score}/100\n${rationale}`,
    opportunities: result.automationOpportunities
      .map(({ task, approach, technology, confidence }) =>
        [task, approach, `${technology} · ${confidence}`].join("\n"),
      )
      .join("\n\n"),
    recommendations: [
      [t("Primary approach"), architecture.recommendedPrimaryApproach],
      ["Revit API", architecture.revitApiRole],
      ["Python / pyRevit", architecture.pythonRole],
      [t("AI reasoning"), architecture.aiRole],
      [t("External processing"), architecture.externalProcessingRole],
    ]
      .map(([label, value]) => label + "\n" + value)
      .join("\n\n"),
    risksAndUnknowns: [
      ...result.risks.map(
        ({ risk, severity, mitigation }) =>
          `${risk} (${severity})\n${mitigation}`,
      ),
      ...result.questionsOrUnknowns,
    ].join("\n\n"),
  };
}

export function prepareConsultation(draft) {
  const parsed = handoffSchema.safeParse(draft);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue.path.at(-1);
    let error = "Please complete this field.";
    if (issue.code === "too_big")
      error = `Use ${limits[field]} characters or fewer.`;
    else if (field === "email") error = "Enter a valid work email address.";
    return { error, field };
  }
  const {
    contact,
    workflow,
    interviewContext,
    technicalAssessment,
    additionalMessage,
  } = parsed.data;
  const sections = [
    ["Role", contact.role],
    ["Workflow", workflow.summary],
    ["Current operational problem", workflow.currentProblem],
    ["Desired outcome", workflow.desiredOutcome],
    [sectionLabels.interviewContext, interviewContext],
    ...Object.entries(technicalAssessment).map(([key, value]) => [
      sectionLabels[key],
      value,
    ]),
    ["Additional message", additionalMessage],
  ];
  const message = [
    "AI Audit consultation (v1)",
    ...sections
      .filter(([, value]) => value)
      .map(([label, value]) => label + "\n" + value),
  ].join("\n\n");
  const payload = buildInquiryPayload({ intent: "audit", ...contact, message });
  if (
    new TextEncoder().encode(JSON.stringify(payload)).byteLength >
    maxInquiryBytes
  ) {
    return {
      error:
        "This request is too large. Shorten the text or remove optional sections.",
    };
  }
  return { payload };
}
