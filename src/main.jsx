import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, useLocation } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { publicPagePath, createPageviewFilter } from "./analytics/pageviews.js";
import LocaleProvider from "./i18n/LocaleProvider.jsx";
import App from "./App.jsx";
import "./index.css";
import ThemeProvider from "./theme/ThemeProvider.jsx";

const filterPageview = createPageviewFilter();

function SiteAnalytics() {
  const { pathname } = useLocation();
  const path = publicPagePath(pathname);
  return <Analytics route={path} path={path} beforeSend={filterPageview} />;
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ThemeProvider>
      <BrowserRouter>
        <LocaleProvider>
          <App />
          {import.meta.env.PROD && <SiteAnalytics />}
        </LocaleProvider>
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>,
);
