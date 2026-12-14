'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import type { Variants } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import { scrollToTarget } from '@/components/SmoothScroll';

const RibbonScene = dynamic(() => import('@/components/RibbonScene'), { ssr: false });

const INTRO_DELAY_S = 0.35;
const STAGGER_S = 0.13;
const LINE_DURATION_S = 1.1;
const ITEM_DURATION_S = 0.9;
const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const SCROLL_FADE_END = 0.7;
const SCROLL_LIFT_PX = -90;
const SCROLL_BLUR_PX = 10;
const CANVAS_FADE_S = 1.6;

const SOCIAL_LINKS = [
  {
    name: 'telegram',
    href: 'https://t.me/Khusanov_Asadbek2000',
    path: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z',
  },
  {
    name: 'linkedin',
    href: 'https://www.linkedin.com/in/asadbek-khusanov',
    path: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  },
  {
    name: 'github',
    href: 'https://github.com/asadbek0512',
    path: 'M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0 1 12 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z',
  },
] as const;

const containerVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: STAGGER_S, delayChildren: INTRO_DELAY_S } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 28, filter: 'blur(8px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: ITEM_DURATION_S, ease: EASE_OUT_EXPO },
  },
};

const lineVariants: Variants = {
  hidden: { y: '110%' },
  visible: { y: '0%', transition: { duration: LINE_DURATION_S, ease: EASE_OUT_EXPO } },
};

export default function Hero() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const [webGlFailed, setWebGlFailed] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  const handleUnavailable = useCallback(() => setWebGlFailed(true), []);
  const handleReady = useCallback(() => setSceneReady(true), []);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const contentOpacity = useTransform(scrollYProgress, [0, SCROLL_FADE_END], [1, 0]);
  const contentY = useTransform(scrollYProgress, [0, 1], [0, SCROLL_LIFT_PX]);
  const contentBlur = useTransform(
    scrollYProgress,
    [0, SCROLL_FADE_END],
    ['blur(0px)', `blur(${SCROLL_BLUR_PX}px)`],
  );

  // static fallback until we know motion is allowed (also covers SSR)
  const [canAnimate, setCanAnimate] = useState(false);
  useEffect(() => {
    setCanAnimate(prefersReducedMotion === false);
  }, [prefersReducedMotion]);
  const showScene = canAnimate && !webGlFailed;

  return (
    <section
      id="home"
      ref={sectionRef}
      className="relative isolate flex min-h-[100svh] items-center justify-center overflow-hidden bg-bg px-5 pb-24 pt-32 md:px-12"
    >
      {/* static gradient: always present, doubles as the no-WebGL / reduced-motion fallback */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-20"
        style={{
          background:
            'radial-gradient(60% 50% at 25% 45%, rgba(198,255,61,0.16), transparent 70%),' +
            'radial-gradient(55% 45% at 78% 58%, rgba(45,224,196,0.14), transparent 70%),' +
            'radial-gradient(90% 60% at 50% 110%, rgba(198,255,61,0.08), transparent 70%)',
        }}
      />

      {showScene && (
        <motion.div
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: sceneReady ? 1 : 0 }}
          transition={{ duration: CANVAS_FADE_S, ease: 'easeOut' }}
        >
          <RibbonScene onUnavailable={handleUnavailable} onReady={handleReady} />
        </motion.div>
      )}

      {/* legibility veil + seamless fade into next section */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-[5]"
        style={{
          background:
            'radial-gradient(60% 50% at 50% 52%, rgba(5,7,10,0.78), transparent 80%),' +
            'linear-gradient(to bottom, transparent 70%, #05070A 100%)',
        }}
      />

      <motion.div
        style={{ opacity: contentOpacity, y: contentY, filter: contentBlur }}
        className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center text-center"
      >
        <motion.div
          className="flex w-full flex-col items-center"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          <motion.div
            variants={itemVariants}
            className="glass mb-8 inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-[12px] font-medium tracking-wide text-ink/80"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inset-0 animate-pulse-dot rounded-full bg-accent" />
              <span className="relative h-2 w-2 rounded-full bg-accent" />
            </span>
            {t('hero.status')}
          </motion.div>

          <motion.p
            variants={itemVariants}
            className="mb-5 text-[12px] font-medium uppercase tracking-[0.32em] text-ink/65"
          >
            {t('hero.title_first')} {t('hero.title_last')} · {t('hero.subtitle')}
          </motion.p>

          <h1 className="font-sans text-[clamp(2.6rem,8.2vw,7rem)] font-semibold leading-[0.98] tracking-[-0.035em] text-ink">
            <span className="block overflow-hidden pb-[0.12em]">
              <motion.span className="block" variants={lineVariants}>
                {t('hero.headline_pre')}
              </motion.span>
            </span>
            <span className="block overflow-hidden pb-[0.14em]">
              <motion.span className="serif-accent block text-gradient-accent" variants={lineVariants}>
                {t('hero.headline_accent')}
              </motion.span>
            </span>
          </h1>

          <motion.p
            variants={itemVariants}
            className="mt-7 max-w-xl text-[15px] leading-relaxed text-ink/80 md:text-[17px]"
          >
            {t('hero.tagline')}
          </motion.p>

          <motion.div
            variants={itemVariants}
            className="mt-10 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center"
          >
            <a
              href="#contact"
              onClick={(event) => {
                event.preventDefault();
                scrollToTarget('#contact');
              }}
              className="group inline-flex items-center justify-center gap-2 rounded-full bg-accent px-7 py-3.5 text-[14px] font-semibold text-bg shadow-accent-glow transition-transform duration-300 hover:-translate-y-0.5 active:scale-[0.97]"
            >
              {t('hero.cta_primary')}
              <svg className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </a>
            <a
              href="#projects"
              onClick={(event) => {
                event.preventDefault();
                scrollToTarget('#projects');
              }}
              className="glass inline-flex items-center justify-center rounded-full px-7 py-3.5 text-[14px] font-medium text-ink transition-colors duration-300 hover:border-accent/50 hover:text-accent"
            >
              {t('hero.cta_secondary')}
            </a>
          </motion.div>
        </motion.div>
      </motion.div>

      {/* bottom bar: location · scroll hint · socials */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: INTRO_DELAY_S + 1.4, duration: 1 }}
        className="absolute inset-x-5 bottom-7 z-10 flex items-end justify-between md:inset-x-12"
      >
        <span className="hidden text-[11px] uppercase tracking-[0.28em] text-ink/40 md:block">
          Seoul — Korea
        </span>

        <div className="mx-auto flex flex-col items-center gap-3 md:mx-0">
          <span className="text-[10px] uppercase tracking-[0.34em] text-ink/40">{t('hero.scroll')}</span>
          <span className="relative block h-10 w-px overflow-hidden bg-white/10">
            <span className="absolute inset-0 animate-scroll-hint bg-accent" />
          </span>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          {SOCIAL_LINKS.map((social) => (
            <a
              key={social.name}
              href={social.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={social.name}
              className="glass flex h-10 w-10 items-center justify-center rounded-full text-ink/60 transition-colors duration-300 hover:border-accent/50 hover:text-accent"
            >
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d={social.path} />
              </svg>
            </a>
          ))}
        </div>
      </motion.div>
    </section>
  );
}
