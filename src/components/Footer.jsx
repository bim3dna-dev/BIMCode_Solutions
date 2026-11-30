import { useLocale } from "../i18n/LocaleProvider.jsx";
import SocialLinks from "./SocialLinks.jsx";
import { businessAddress, businessMapsUrl } from "../data/business-location.js";
import logoPng from "../assets/Logo BIMCode Solutions 4 Final.png";

export default function Footer() {
  const { t } = useLocale();
  return (
    <footer className="border-t border-slate-200/70 bg-white/80 py-8 text-sm text-slate-500 transition dark:border-slate-800/70 dark:bg-slate-950/80 dark:text-slate-400">
      <div className="section-container flex flex-col gap-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-6">
        <a
          href="/#hero"
          className="flex items-center gap-3 transition hover:text-brand-600 dark:hover:text-brand-300"
        >
          <img
            src={logoPng}
            alt={t("BIMCode Solutions logo")}
            className="h-10 w-10 rounded-xl border border-slate-200 shadow-sm dark:border-slate-700"
          />
          <div className="leading-tight text-sm font-semibold tracking-[0.08em] text-slate-700 dark:text-slate-200">
            <span className="text-lg font-bold text-slate-900 dark:text-slate-100">
              BIMCode{" "}
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Solutions
              </span>
            </span>
            <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
              {t("Revit + Python + AI automation")}
            </div>
          </div>
        </a>
        <nav className="flex flex-wrap items-center justify-center gap-4 text-center md:justify-start">
          <a
            href="/#hero"
            className="transition hover:text-[#4f6a7d] dark:hover:text-[#9bb6c9]"
          >
            {t("Home")}
          </a>
          <a
            href="/solutions"
            className="transition hover:text-[#4f6a7d] dark:hover:text-[#9bb6c9]"
          >
            {t("Solutions")}
          </a>
          <a
            href="/case-study"
            className="transition hover:text-[#4f6a7d] dark:hover:text-[#9bb6c9]"
          >
            {t("Case Study")}
          </a>
          <a
            href="/#about"
            className="transition hover:text-[#4f6a7d] dark:hover:text-[#9bb6c9]"
          >
            {t("About")}
          </a>
          <a
            href="/#contact"
            className="transition hover:text-[#4f6a7d] dark:hover:text-[#9bb6c9]"
          >
            {t("Contact")}
          </a>
        </nav>
        <div className="flex flex-col items-center gap-2 md:items-start">
          <SocialLinks />
          <a
            href="mailto:emin@bimcodesolutions.com"
            className="transition hover:text-[#4f6a7d] dark:hover:text-[#9bb6c9]"
          >
            {t("emin@bimcodesolutions.com")}
          </a>
          <a
            href={businessMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="max-w-xs text-center transition hover:text-[#4f6a7d] dark:hover:text-[#9bb6c9] md:text-left"
          >
            {businessAddress}
          </a>
        </div>
        <p className="text-center md:text-left">
          &copy; {new Date().getFullYear()}{" "}
          {t("BIMCode Solutions. All rights reserved.")}
        </p>
      </div>
      <details className="section-container mt-4">
        <summary className="w-fit cursor-pointer rounded font-medium underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">
          {t("Website analytics and privacy")}
        </summary>
        <div className="mt-2 max-w-3xl space-y-2 leading-relaxed">
          <p>
            {t(
              "We use Vercel Web Analytics to count visits without analytics cookies. Vercel estimates visitor numbers using a temporary identifier derived from the request.",
            )}
          </p>
          <p>
            {t(
              "Our aggregate reports show public pages visited, referring sites, countries, device types, browsers and operating systems. We exclude URL queries and fragments, contact form entries, AI Audit inputs, interview answers and assessments from analytics.",
            )}
          </p>
          <a
            href="https://vercel.com/docs/analytics/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("{name} (opens in a new tab)", {
              name: t("How Vercel counts visitors"),
            })}
            className="inline-block rounded underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
          >
            {t("How Vercel counts visitors")}
          </a>
        </div>
      </details>
    </footer>
  );
}
