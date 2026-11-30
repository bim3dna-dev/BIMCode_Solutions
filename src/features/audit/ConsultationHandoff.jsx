import { useEffect, useRef, useState } from "react";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import { contactEmail, postInquiry } from "../contact/inquiry.js";
import {
  createConsultationDraft,
  limits,
  prepareConsultation,
  sectionLabels,
  sectionSuggestions,
} from "./consultation-handoff.js";

const inputClass =
  "mt-1 block w-full min-w-0 rounded-xl border border-slate-300 bg-white p-3 text-base text-slate-900 focus-visible:outline-brand-500 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100";
const endpoint = import.meta.env.VITE_CONTACT_FORM_ENDPOINT;
const deliveryError =
  "Delivery could not be confirmed. Your edits are still here. Check before sending again.";

export default function ConsultationHandoff({
  submission,
  result,
  answers,
  onSendingChange,
}) {
  const { t } = useLocale();
  const [draft, setDraft] = useState(null);
  const [authorized, setAuthorized] = useState(false);
  const [status, setStatus] = useState("idle");
  const [issue, setIssue] = useState(null);
  const request = useRef(null);
  const delivered = useRef(false);
  const opener = useRef(null);
  const heading = useRef(null);
  const open = Boolean(draft);
  const sending = status === "sending";
  const sent = status === "sent";

  useEffect(() => {
    if (open || sent) heading.current?.focus();
  }, [open, sent]);
  useEffect(() => {
    function leavePage() {
      request.current?.abort();
      request.current = null;
    }
    function restorePage(event) {
      if (!event.persisted || delivered.current) return;
      setDraft(null);
      setIssue(null);
      setAuthorized(false);
      setStatus("idle");
      onSendingChange(false);
    }
    window.addEventListener("pagehide", leavePage);
    window.addEventListener("pageshow", restorePage);
    return () => {
      leavePage();
      window.removeEventListener("pagehide", leavePage);
      window.removeEventListener("pageshow", restorePage);
    };
  }, [onSendingChange]);

  function edit(group, field, value) {
    setDraft((current) =>
      group
        ? { ...current, [group]: { ...current[group], [field]: value } }
        : { ...current, [field]: value },
    );
    setAuthorized(false);
    setIssue(null);
  }

  async function send(event) {
    event.preventDefault();
    if (request.current || delivered.current || !authorized || !endpoint)
      return;
    const prepared = prepareConsultation(draft);
    if (prepared.error) {
      setIssue(prepared);
      if (prepared.field)
        document.getElementById("consultation-" + prepared.field)?.focus();
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setStatus("sending");
    setIssue(null);
    onSendingChange(true);
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await postInquiry(endpoint, prepared.payload, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
      });
      if (response.status !== 204) {
        const ack = await response.json();
        if (
          !ack ||
          typeof ack !== "object" ||
          Array.isArray(ack) ||
          ack.ok === false ||
          ack.success === false ||
          ack.error ||
          ack.errors?.length
        ) {
          throw new Error(deliveryError);
        }
      }
      if (request.current !== controller) return;
      delivered.current = true;
      setDraft(null);
      setStatus("sent");
    } catch {
      if (request.current !== controller) return;
      setIssue({ error: deliveryError });
      setAuthorized(false);
      setStatus("idle");
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        onSendingChange(false);
      }
    }
  }

  if (sent)
    return (
      <p
        ref={heading}
        tabIndex={-1}
        role="status"
        className="mt-5 scroll-mt-48 font-semibold text-brand-700 dark:text-brand-200"
      >
        {t("Your consultation request was sent to BIMCode Solutions.")}
      </p>
    );
  if (!open)
    return (
      <button
        ref={opener}
        type="button"
        className="btn-primary mt-5 max-w-full px-5 py-3 text-sm font-semibold"
        onClick={() => setDraft(createConsultationDraft(submission))}
      >
        {t("Request a Consultation About This Assessment")}
      </button>
    );

  const suggestions = sectionSuggestions(result, answers, t);
  function field(
    group,
    key,
    label,
    { rows, required = false, type = "text" } = {},
  ) {
    const id = "consultation-" + key;
    const invalid = issue?.field === key;
    const props = {
      id,
      required,
      maxLength: limits[key],
      className: inputClass,
      value: (group ? draft[group][key] : draft[key]) ?? "",
      onChange: (event) => edit(group, key, event.target.value),
      "aria-invalid": invalid || undefined,
      "aria-describedby": invalid ? "consultation-error" : undefined,
    };
    return (
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
          {required ? " *" : t(" (optional)")}
        </label>
        {rows ? (
          <textarea {...props} rows={rows} />
        ) : (
          <input {...props} type={type} />
        )}
      </div>
    );
  }
  return (
    <form
      method="post"
      onSubmit={send}
      noValidate
      autoComplete="off"
      aria-labelledby="consultation-title"
      aria-busy={sending}
      className="mt-6 min-w-0 rounded-2xl border border-brand-200 bg-brand-50/40 p-4 sm:p-6 dark:border-slate-600 dark:bg-slate-900"
    >
      <h4
        id="consultation-title"
        ref={heading}
        tabIndex={-1}
        className="scroll-mt-48 text-xl font-semibold focus:outline-none"
      >
        {t("Review your consultation request")}
      </h4>
      {!endpoint && (
        <p role="status" className="mt-2 text-sm">
          {t(
            "Online sending is unavailable. You can email BIMCode Solutions directly.",
          )}{" "}
          <a className="underline" href={"mailto:" + contactEmail}>
            {contactEmail}
          </a>
        </p>
      )}
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
        {t(
          "Edit the details you want BIMCode Solutions to receive. Your request also includes its type, website source and submission time. Fields marked * are required.",
        )}
      </p>
      <fieldset disabled={sending} className="mt-5 min-w-0 space-y-4">
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {field("contact", "fullName", t("Full Name"), { required: true })}
          {field("contact", "email", t("Work email"), {
            type: "email",
            required: true,
          })}
          {field("contact", "company", t("Company"))}
          {field("contact", "role", t("Role"))}
        </div>
        {field("workflow", "summary", t("Workflow summary"), {
          rows: 4,
          required: true,
        })}
        {field("workflow", "currentProblem", t("Current operational problem"), {
          rows: 2,
        })}
        {field("workflow", "desiredOutcome", t("Desired outcome"), { rows: 2 })}
        <fieldset className="min-w-0 space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <legend className="px-1 text-sm font-semibold">
            {t("Choose assessment details to share")}
          </legend>
          {Object.entries(sectionLabels)
            .filter(([key]) => suggestions[key])
            .map(([key, label]) => {
              const group =
                key === "interviewContext" ? null : "technicalAssessment";
              const included =
                (group ? draft[group][key] : draft[key]) !== undefined;
              return (
                <div key={key}>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      id={"include-" + key}
                      type="checkbox"
                      checked={included}
                      className="mt-1"
                      onChange={(event) =>
                        edit(
                          group,
                          key,
                          event.target.checked ? suggestions[key] : undefined,
                        )
                      }
                    />
                    {t(label)}
                  </label>
                  {included &&
                    field(
                      group,
                      key,
                      t("Edit {section}", { section: t(label) }),
                      { rows: 4 },
                    )}
                </div>
              );
            })}
        </fieldset>
        {field(null, "additionalMessage", t("Additional message"), { rows: 3 })}
        <label className="flex items-start gap-2 text-sm font-medium">
          <input
            id="consultation-consent"
            type="checkbox"
            checked={authorized}
            disabled={!endpoint}
            className="mt-1"
            onChange={(event) => setAuthorized(event.target.checked)}
          />
          {t(
            "I authorize BIMCode Solutions to receive the information shown in this request.",
          )}
        </label>
        {issue && (
          <p
            id="consultation-error"
            role="alert"
            className="text-sm text-red-700 dark:text-red-300"
          >
            {t(issue.error)}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={!authorized || sending || !endpoint}
            className="btn-primary px-5 py-3 text-sm font-semibold disabled:opacity-60"
          >
            {t(sending ? "Sending..." : "Send consultation request")}
          </button>
          <button
            type="button"
            className="btn-ghost px-5 py-3 text-sm"
            onClick={() => {
              setDraft(null);
              setIssue(null);
              setAuthorized(false);
              requestAnimationFrame(() => opener.current?.focus());
            }}
          >
            {t("Cancel request")}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
