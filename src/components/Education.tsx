'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { EDUCATION } from '@/data/career';
import SectionHeading from '@/components/SectionHeading';
import Timeline, { TimelineNode, TimelineReveal } from '@/components/Timeline';
import TiltCard from '@/components/TiltCard';

const LOGO_SIZES = '(max-width: 768px) 80vw, 260px';

interface LogoPanelProps {
  src: string;
  alt: string;
  fallbackText: string;
}

function LogoPanel({ src, alt, fallbackText }: LogoPanelProps) {
  const [hasError, setHasError] = useState(false);

  return (
    <div className="flex bg-white/[0.04] p-4 md:p-5">
      <div className="relative flex min-h-[190px] w-full items-center justify-center overflow-hidden rounded-2xl bg-white md:min-h-[260px]">
        {hasError ? (
          <span className="serif-accent text-6xl text-bg">{fallbackText}</span>
        ) : (
          <Image
            src={src}
            alt={alt}
            fill
            sizes={LOGO_SIZES}
            className="object-contain p-4"
            onError={() => setHasError(true)}
          />
        )}
      </div>
    </div>
  );
}

export default function Education() {
  const { t } = useLanguage();

  return (
    <section
      id="education"
      aria-label={t('education.title')}
      className="relative overflow-x-clip px-5 py-16 font-sans md:px-12 md:py-32"
    >
      <div
        aria-hidden="true"
        className="section-glow pointer-events-none absolute inset-0 -z-10"
        style={{
          background: 'radial-gradient(45% 40% at 20% 40%, rgba(198,255,61,0.07), transparent 70%)',
        }}
      />

      <div className="mx-auto max-w-4xl">
        <SectionHeading
          className="mb-14 md:mb-20"
          eyebrow={t('education.title')}
          pre={t('education.headline_pre')}
          accent={t('education.headline_accent')}
        />

        <Timeline>
          {EDUCATION.map((entry) => (
            <div key={entry.id} className="relative pl-12 md:pl-16">
              <TimelineNode topClass="top-9 md:top-11" />
              <TimelineReveal>
                <TiltCard maxTiltDeg={5} pointerTilt={false} gyro gloss>
                <article className="glass-strong group grid overflow-hidden rounded-[1.75rem] transition-[border-color,box-shadow] duration-500 hover:border-accent/40 hover:shadow-accent-glow md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                  <LogoPanel
                    src={entry.logoSrc}
                    alt={t(entry.universityKey)}
                    fallbackText={entry.fallbackText}
                  />
                  <div className="p-6 md:p-10">
                    <p className="glass mb-5 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-medium uppercase tracking-[0.2em] text-ink/80">
                      <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(198,255,61,0.9)]" />
                      {t(entry.periodKey)}
                    </p>
                    <h3 className="text-[clamp(1.7rem,3.4vw,2.5rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-ink">
                      {t(entry.universityKey)}
                    </h3>
                    {t(entry.universityKrKey) !== t(entry.universityKey) && (
                      <p className="serif-accent text-gradient-accent mt-1 pb-1 text-[1.6rem] leading-tight md:text-[1.9rem]">
                        {t(entry.universityKrKey)}
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="glass rounded-full px-3.5 py-1.5 text-[12.5px] font-medium text-ink/85">
                        {t(entry.degreeKey)}
                      </span>
                      {t(entry.degreeKrKey) !== t(entry.degreeKey) && (
                        <span className="glass rounded-full px-3.5 py-1.5 text-[12.5px] font-medium text-accent">
                          {t(entry.degreeKrKey)}
                        </span>
                      )}
                    </div>
                    <p className="mt-5 break-keep text-[14.5px] leading-relaxed text-ink/65 md:text-[15.5px]">
                      {t(entry.descriptionKey)}
                    </p>
                  </div>
                </article>
                </TiltCard>
              </TimelineReveal>
            </div>
          ))}
        </Timeline>
      </div>
    </section>
  );
}
