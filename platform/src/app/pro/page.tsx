"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import SiteHeader from "@/components/site-header";
import {
  DEFAULT_LOCALE,
  isLocale,
  t,
  type Locale,
} from "@/lib/i18n/messages";
import type { ProviderState } from "@/lib/provider";
import { Countdown, ExtendCard, HoursSection, ProfileSection, ServicesSection, StatGrid } from "./sections";
import styles from "./pro.module.css";

const TOKEN_KEY = "ba-pro-token";

function Desk() {
  const params = useSearchParams();
  const rawLocale = params.get("locale");
  const locale: Locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;

  const [token, setToken] = useState<string | null>(null);
  const [data, setData] = useState<ProviderState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const fromUrl = params.get("token");
    if (fromUrl) {
      sessionStorage.setItem(TOKEN_KEY, fromUrl);
      setToken(fromUrl);
      const clean = new URL(window.location.href);
      clean.searchParams.delete("token");
      window.history.replaceState({}, "", clean.toString());
    } else {
      setToken(sessionStorage.getItem(TOKEN_KEY));
    }
  }, [params]);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch("/api/provider", {
        headers: { "x-provider-token": token },
        cache: "no-store",
      });
      if (response.status === 401) {
        setError(t(locale, "pro.invalidLink"));
        return;
      }
      if (!response.ok) throw new Error("load failed");
      setData((await response.json()) as ProviderState);
      setError(null);
    } catch {
      setError(t(locale, "pro.loadError"));
    }
  }, [token, locale]);

  useEffect(() => {
    void load();
  }, [load]);

  const onAction = async (action: string, input: Record<string, unknown> = {}) => {
    if (!token) return;
    setNotice(t(locale, "pro.saving"));
    try {
      const response = await fetch("/api/provider", {
        method: "POST",
        headers: { "content-type": "application/json", "x-provider-token": token },
        body: JSON.stringify({ action, ...input }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? "request failed");
      await load();
      setNotice(t(locale, "pro.saved"));
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : t(locale, "pro.loadError"));
    }
  };

  const expired =
    data !== null &&
    (!data.accessUntil || new Date(data.accessUntil).getTime() <= Date.now());

  return (
    <>
      <SiteHeader locale={locale} pathname="/pro" params={{ locale }} />
      <main className={styles.page} data-testid="pro-desk">
        <div className={styles.intro}>
          <div>
            <h1 className={styles.title}>{t(locale, "pro.title")}</h1>
            <p className={styles.subtitle}>{t(locale, "pro.subtitle")}</p>
          </div>
          {data && <Countdown locale={locale} accessUntil={data.accessUntil} />}
        </div>

        {error && <p className={styles.notice} role="alert">{error}</p>}
        {notice && <p className={styles.muted} role="status">{notice}</p>}

        {data && expired && <ExtendCard locale={locale} onAction={onAction} />}

        {data && !expired && (
          <div className={styles.grid}>
            <StatGrid locale={locale} data={data} />
            <ServicesSection locale={locale} data={data} onAction={onAction} />
            <HoursSection locale={locale} data={data} onAction={onAction} />
            <ProfileSection locale={locale} data={data} onAction={onAction} />
          </div>
        )}
      </main>
    </>
  );
}

export default function ProPage() {
  return (
    <Suspense fallback={null}>
      <Desk />
    </Suspense>
  );
}
