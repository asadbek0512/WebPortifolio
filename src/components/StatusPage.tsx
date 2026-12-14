'use client';

import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';

interface StatusPageProps {
  code: string;
  titleKey: string;
  textKey: string;
  /** When given, a "try again" button is shown (error boundary reset). */
  onRetry?: () => void;
}

const BUTTON_BASE =
  'inline-flex items-center justify-center rounded-full px-7 py-3.5 text-[14px] font-semibold transition-transform duration-300 hover:-translate-y-0.5 active:scale-[0.97]';

/** Shared on-brand layout for the 404 and error screens. */
export default function StatusPage({ code, titleKey, textKey, onRetry }: StatusPageProps) {
  const { t } = useLanguage();

  return (
    <main
      id="main-content"
      className="relative isolate flex min-h-[100svh] items-center justify-center overflow-hidden bg-bg px-5 py-24 text-center"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(60% 50% at 30% 45%, rgba(198,255,61,0.14), transparent 70%),' +
            'radial-gradient(55% 45% at 75% 60%, rgba(45,224,196,0.12), transparent 70%)',
        }}
      />
      <div className="mx-auto flex max-w-xl flex-col items-center">
        <p className="serif-accent text-gradient-accent pb-2 text-[clamp(5rem,22vw,11rem)] leading-none" aria-hidden="true">
          {code}
        </p>
        <h1 className="mt-4 font-sans text-[clamp(1.8rem,5vw,3rem)] font-semibold leading-tight tracking-[-0.03em] text-ink">
          {t(titleKey)}
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-ink/80 md:text-[17px]">{t(textKey)}</p>
        <div className="mt-10 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className={`${BUTTON_BASE} glass text-ink hover:text-accent`}
            >
              {t('errors.retry')}
            </button>
          )}
          <Link href="/" className={`${BUTTON_BASE} bg-accent text-bg shadow-accent-glow`}>
            {t('errors.back_home')}
          </Link>
        </div>
      </div>
    </main>
  );
}
