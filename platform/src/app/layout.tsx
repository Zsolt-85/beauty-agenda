import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Marketplace — find and book local professionals",
  description:
    "An open catalog of verified local professionals. Prices are display only; you pay the provider in person.",
};

// Locale is carried in `?locale=` so server components stay shared and the
// chosen language is part of every shareable URL.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ro">
      <body>
        <style>{`
          :root { color-scheme: light; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
          body { margin: 0 auto; padding: 1.5rem; max-width: 64rem; line-height: 1.5; color: #24302b; }
          header { display: flex; flex-wrap: wrap; gap: 1.5rem; align-items: center;
                   padding-bottom: 1rem; border-bottom: 1px solid #dce5df; }
          header nav { display: flex; gap: 0.85rem; }
          header a { color: inherit; }
          main { padding-top: 1.5rem; }
          form[role="search"] { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: end; }
          form[role="search"] label { display: block; font-size: 0.85rem; }
          ul { padding-left: 1.25rem; }
          li { margin-bottom: 0.75rem; }
          [data-testid="complementary-suggestion"], [data-testid="platform-review"],
          [data-testid="legacy-testimonials"] blockquote { padding: 0.5rem 0; }
        `}</style>
        {/* Keep the document language in sync with the URL locale, including
            on a hard reload of a shared `/p/<slug>?locale=hu` link. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "var l=new URLSearchParams(location.search).get('locale');" +
              "if(['ro','hu','en'].indexOf(l)>=0)document.documentElement.lang=l;",
          }}
        />
        {children}
      </body>
    </html>
  );
}
