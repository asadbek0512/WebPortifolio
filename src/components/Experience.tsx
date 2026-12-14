'use client';

import { motion } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import { EXPERIENCE } from '@/data/career';
import SectionHeading from '@/components/SectionHeading';
import Timeline, { TimelineNode, TimelineReveal } from '@/components/Timeline';
import TiltCard from '@/components/TiltCard';

const INDEX_PAD = 2;

export default function Experience() {
  const { t } = useLanguage();

  return (
    <section
      id="experience"
      aria-label={t('experience.title')}
      className="relative overflow-x-clip px-5 py-16 font-sans md:px-12 md:py-36"
    >
      <div
        aria-hidden="true"
        className="section-glow pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(40% 30% at 85% 12%, rgba(198,255,61,0.08), transparent 70%),' +
            'radial-gradient(45% 35% at 10% 75%, rgba(45,224,196,0.06), transparent 70%)',
        }}
      />

      <div className="mx-auto max-w-4xl">
        <SectionHeading
          className="mb-14 md:mb-20"
          eyebrow={t('experience.title')}
          pre={t('experience.headline_pre')}
          accent={t('experience.headline_accent')}
        />

        {EXPERIENCE.map((entry) => {
          const bullets = Array.from({ length: entry.descCount }, (_, i) =>
            t(`${entry.descKeyPrefix}${i + 1}`),
          ).filter(Boolean);

          return (
            <Timeline key={entry.id}>
              <div className="relative pb-6 pl-12 md:pl-16">
                <TimelineNode topClass="top-9 md:top-11" />
                <TimelineReveal>
                  <TiltCard maxTiltDeg={5} pointerTilt={false} gyro gloss>
                  <div className="glass-strong relative overflow-hidden rounded-[1.75rem] p-6 md:p-10">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-accent/15 blur-3xl"
                    />
                    <p className="glass mb-5 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-medium uppercase tracking-[0.2em] text-ink/80">
                      <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(198,255,61,0.9)]" />
                      {t(entry.periodKey)}
                    </p>
                    <h3 className="text-[clamp(1.9rem,4.4vw,3.2rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-ink">
                      {t(entry.roleKey)}
                    </h3>
                    <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[15px] text-ink/60 md:text-[17px]">
                      <span className="serif-accent text-gradient-accent pb-1 text-[1.7rem] leading-none md:text-[2.1rem]">
                        {entry.company}
                      </span>
                      <span aria-hidden="true">•</span>
                      <span>{t(entry.locationKey)}</span>
                    </p>
                  </div>
                  </TiltCard>
                </TimelineReveal>
              </div>

              <ol className="list-none">
                {bullets.map((text, i) => (
                  <li key={`${entry.id}-${i}`} className="relative pb-1 pl-12 md:pl-16">
                    <TimelineNode small topClass="top-[1.6rem] md:top-[1.75rem]" />
                    <TimelineReveal>
                      <div className="group flex gap-4 border-b border-white/[0.06] py-5 md:gap-6 md:py-6">
                        <span className="mt-[0.2rem] shrink-0 font-body text-[12px] tabular-nums tracking-wider text-accent/70">
                          {String(i + 1).padStart(INDEX_PAD, '0')}
                        </span>
                        <p className="break-keep text-[15px] leading-relaxed text-ink/65 transition-colors duration-300 group-hover:text-ink md:text-[16.5px]">
                          {text}
                        </p>
                      </div>
                    </TimelineReveal>
                  </li>
                ))}
              </ol>
            </Timeline>
          );
        })}
      </div>
    </section>
  );
}
