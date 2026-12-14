'use client';

import { useLanguage } from '@/contexts/LanguageContext';
import { MAIN_CONTENT_ID } from '@/lib/siteConfig';

/** First focusable element on the page; jumps keyboard users past the nav. */
export default function SkipLink() {
  const { t } = useLanguage();
  return (
    <a href={`#${MAIN_CONTENT_ID}`} className="skip-link">
      {t('nav.skip_to_content')}
    </a>
  );
}
