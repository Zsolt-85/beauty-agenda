import { FAQ_ITEMS, GALLERY } from "@/lib/content";
import { t, type Locale } from "@/lib/i18n/messages";
import type { ProviderContactLinks } from "@/lib/provider-contact";
import styles from "./LandingExtras.module.css";

/**
 * Content carried over from the retired static landing page: direct contact,
 * the original FAQ and the real gallery. Business text is shown verbatim;
 * only section labels and link names are translated.
 */
export default function LandingExtras({
  locale,
  contact,
}: {
  locale: Locale;
  contact: ProviderContactLinks;
}) {
  return (
    <div className={styles.sections}>
      <section className={styles.section} aria-labelledby="profile-contact-heading">
        <h2 id="profile-contact-heading" className={styles.heading}>
          {t(locale, "profile.contact.title")}
        </h2>
        <div className={styles.links}>
          <a className={styles.primary} href={contact.whatsapp}>
            {t(locale, "profile.contact.whatsapp")}
          </a>
          <a className={styles.secondary} href={contact.phoneHref}>
            {t(locale, "profile.contact.call")} · {contact.phoneDisplay}
          </a>
          <a
            className={styles.secondary}
            href={contact.facebook}
            target="_blank"
            rel="noopener noreferrer"
          >
            Facebook
          </a>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="profile-faq-heading">
        <h2 id="profile-faq-heading" className={styles.heading}>
          {t(locale, "profile.faq.title")}
        </h2>
        <div className={styles.faq}>
          {FAQ_ITEMS.map((item) => (
            <details key={item.id} className={styles.item}>
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="profile-gallery-heading">
        <h2 id="profile-gallery-heading" className={styles.heading}>
          {t(locale, "profile.gallery.title")}
        </h2>
        <div className={styles.gallery} data-testid="provider-gallery">
          {GALLERY.map((image) => (
            <img
              key={image.key}
              src={image.src}
              alt={image.alt}
              width={800}
              height={600}
              loading="lazy"
              decoding="async"
            />
          ))}
        </div>
      </section>
    </div>
  );
}
