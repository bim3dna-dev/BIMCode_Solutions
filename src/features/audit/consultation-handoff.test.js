import test from "node:test";
import assert from "node:assert/strict";
import { validInput, validResult } from "../../../server/audit/fixtures.js";
import {
  createConsultationDraft,
  limits,
  maxInquiryBytes,
  prepareConsultation,
  sectionLabels,
  sectionSuggestions,
} from "./consultation-handoff.js";
import { buildInquiryPayload, buildManualMailto } from "../contact/inquiry.js";
import { translate } from "../../i18n/locale.js";

const draft = () => createConsultationDraft(validInput());
const answers = [{ question: "Which views?", answer: "Only issue views" }];
const suggestions = () =>
  sectionSuggestions(validResult(), answers, (label) => label);

test("v1 review copies editable contact and workflow facts exclusively from intake", () => {
  const input = validInput();
  const review = createConsultationDraft(input);
  assert.deepEqual(review, {
    schemaVersion: 1,
    contact: {
      fullName: input.contact.name,
      email: input.contact.email,
      company: input.contact.company,
      role: input.contact.role,
    },
    workflow: {
      summary: input.workflow.title + "\n\n" + input.workflow.description,
      currentProblem: input.workflow.painPoint,
      desiredOutcome: input.workflow.desiredOutcome,
    },
    technicalAssessment: {},
    additionalMessage: "",
  });
  review.contact.fullName = "Edited";
  review.workflow.summary = "Edited";
  assert.equal(input.contact.name, "Alex Example");
  assert.equal(input.workflow.title, "Pipe tagging");
});

test("a consultation uses the existing flat Formspree fields and omits every unselected section", () => {
  const { payload } = prepareConsultation(draft());
  assert.deepEqual(Object.keys(payload), [
    "inquiryType",
    "intent",
    "fullName",
    "email",
    "company",
    "workflowToAutomate",
    "timestamp",
    "source",
  ]);
  assert.ok(Object.values(payload).every((v) => typeof v === "string"));
  assert.equal(payload.inquiryType, "BIM Automation Audit");
  assert.equal(payload.intent, "audit");
  assert.match(payload.workflowToAutomate, /^AI Audit consultation \(v1\)/);
  for (const value of Object.values(suggestions()))
    assert.ok(!payload.workflowToAutomate.includes(value));
  for (const label of Object.values(sectionLabels))
    assert.ok(!payload.workflowToAutomate.includes(label));
});

test("each optional section is independently editable and removable in the outgoing inquiry", () => {
  const options = suggestions();
  assert.match(options.interviewContext, /Which views\?\nOnly issue views/);
  assert.match(options.feasibility, /75\/100/);
  assert.match(options.opportunities, /Place pipe tags/);
  assert.match(options.recommendations, /Revit API/);
  assert.match(options.risksAndUnknowns, /Unsupported tag families/);
  assert.match(options.risksAndUnknowns, /Which tag family/);
  for (const [key, value] of Object.entries(options)) {
    const review = draft();
    const group =
      key === "interviewContext" ? review : review.technicalAssessment;
    group[key] = value;
    let text = prepareConsultation(review).payload.workflowToAutomate;
    assert.ok(text.includes(value));
    for (const [other, label] of Object.entries(sectionLabels))
      if (other !== key) assert.ok(!text.includes(label));
    group[key] = "Customer edit";
    review.additionalMessage = "Discuss a pilot";
    review.workflow.currentProblem = "";
    review.contact.company = "";
    const { payload } = prepareConsultation(review);
    assert.ok(
      payload.workflowToAutomate.includes("Customer edit") &&
        payload.workflowToAutomate.includes("Discuss a pilot"),
    );
    assert.ok(
      !payload.workflowToAutomate.includes(value) &&
        !payload.workflowToAutomate.includes("Current operational problem"),
    );
    assert.equal(payload.company, "");
    group[key] = undefined;
    assert.ok(
      !prepareConsultation(review).payload.workflowToAutomate.includes(
        sectionLabels[key],
      ),
    );
  }
});

test("invalid fields, versions, unexpected properties and overlong selections are rejected", () => {
  for (const mutate of [
    (d) => {
      d.schemaVersion = 2;
    },
    (d) => {
      d.contact.email = "invalid";
    },
    (d) => {
      d.contact.fullName = "   ";
    },
    (d) => {
      d.workflow.summary = " ";
    },
    (d) => {
      d.contact.role = "x".repeat(limits.role + 1);
    },
    (d) => {
      d.interviewContext = "x".repeat(limits.interviewContext + 1);
    },
    (d) => {
      d.technicalAssessment.feasibility = "x".repeat(limits.feasibility + 1);
    },
    (d) => {
      d.technicalAssessment.sessionId = "sample";
    },
    (d) => {
      d.additionalMessage = {};
    },
  ]) {
    const review = draft();
    mutate(review);
    assert.ok(prepareConsultation(review).error);
    assert.equal(prepareConsultation(review).payload, undefined);
  }
});

test("the cap applies to UTF-8 bytes of the entire serialized inquiry", () => {
  const review = draft();
  review.interviewContext = "界".repeat(limits.interviewContext);
  const small = prepareConsultation(review).payload;
  assert.ok(Buffer.byteLength(JSON.stringify(small)) <= maxInquiryBytes);
  review.additionalMessage = "界".repeat(limits.additionalMessage);
  assert.match(prepareConsultation(review).error, /too large/);
  review.additionalMessage = "";
  assert.ok(prepareConsultation(review).payload);
});

test("manual inquiries preserve all three routing labels, body fields and email fallback", () => {
  for (const [intent, label] of Object.entries({
    audit: "BIM Automation Audit",
    tool: "Custom Tool Development",
    retainer: "Automation Retainer",
  })) {
    const payload = buildInquiryPayload({
      intent,
      fullName: "Example",
      email: "person@example.test",
      company: "",
      message: "Manually entered & reviewed",
    });
    assert.equal(payload.inquiryType, label);
    assert.equal(payload.workflowToAutomate, "Manually entered & reviewed");
    const mail = new URL(buildManualMailto(payload));
    assert.equal(mail.pathname, "emin@bimcodesolutions.com");
    assert.ok(
      mail.searchParams.get("body").includes(payload.workflowToAutomate),
    );
    assert.ok(mail.searchParams.get("subject").includes(label));
  }
});

test("handoff controls and feedback localize across all four site languages", () => {
  const labels = [
    "Request a Consultation About This Assessment",
    "Review your consultation request",
    "Send consultation request",
    "Your consultation request was sent to BIMCode Solutions.",
    "Additional message",
    "Cancel request",
    ...Object.values(sectionLabels),
  ];
  for (const label of labels) {
    assert.equal(translate("en", label), label);
    for (const locale of ["nl", "de", "bs"])
      assert.notEqual(translate(locale, label), label);
  }
});
