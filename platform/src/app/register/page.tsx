import ProviderForm from "@/components/provider-form";
import SiteHeader from "@/components/site-header";
import { DEFAULT_LOCALE, isLocale, t } from "@/lib/i18n/messages";
import { localeHref } from "@/lib/links";
import styles from "./page.module.css";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const search = await searchParams;
  const locale = isLocale(search.locale) ? search.locale : DEFAULT_LOCALE;

  return (
    <>
      <SiteHeader locale={locale} pathname="/register" />
      <main className={styles.page}>
        <a className={styles.back} href={localeHref("/", locale)}>
          ← {t(locale, "profile.back")}
        </a>
        <h1>{t(locale, "register.title")}</h1>
        <p className={styles.lead}>{t(locale, "register.subtitle")}</p>
        <ProviderForm locale={locale} />
      </main>
    </>
  );
}
