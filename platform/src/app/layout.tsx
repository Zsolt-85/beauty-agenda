import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import RemoteFonts from "@/components/remote-fonts";
import { BRAND, wordmark } from "@/lib/brand";
import { DEFAULT_LOCALE, isLocale, t } from "@/lib/i18n/messages";
import "./globals.css";

export const metadata: Metadata = {
  title: `${wordmark()} — booking pentru specialiști`,
  description: t(DEFAULT_LOCALE, "catalog.subtitle"),
};

// Locale is carried in `?locale=` so server components stay shared and the
// chosen language is part of every shareable URL. Middleware validates it into
// `x-ui-locale`; the document language is rendered on the server.
export default async function RootLayout({ children }: { children: ReactNode }) {
  const requested = (await headers()).get("x-ui-locale");
  const locale = isLocale(requested) ? requested : DEFAULT_LOCALE;

  return (
    <html lang={locale}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <RemoteFonts />
        <a className="skip-link" href="#main-content">
          {t(locale, "nav.skip")}
        </a>
        <div id="main-content" tabIndex={-1}>
          {children}
        </div>
        <div className="badge-dock" aria-hidden="true">
          <span className="badge-dock-name">
            {BRAND.first} <strong>{BRAND.last}</strong>
          </span>
        </div>
      </body>
    </html>
  );
}
