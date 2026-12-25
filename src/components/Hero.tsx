'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { motion, useInView, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import { scrollToTarget } from '@/components/SmoothScroll';
import { SocialRow } from '@/components/SocialLinks';
import { useIdleAfterLoad } from '@/hooks/useIdleAfterLoad';
import { useIsPhone } from '@/hooks/useIsPhone';
import { useCanvasSlot } from '@/hooks/useCanvasSlot';
import { usePerfTier } from '@/hooks/usePerfTier';
import { useTiltPermission } from '@/hooks/useDeviceTilt';
import SplitText from '@/components/SplitText';
import HeroCssShapes from '@/components/HeroCssShapes';
import { PHONE_CANVAS_LIMIT, UNLIMITED_CANVASES } from '@/lib/canvasSlots';
import { reportWebGlFailure } from '@/lib/perfTier';
import { requestTilt } from '@/lib/deviceTilt';
import { haptic, HAPTIC_SELECT_MS } from '@/lib/haptics';

const RibbonScene = dynamic(() => import('@/components/RibbonScene'), { ssr: false });

const INTRO_DELAY_S = 0.35;
const STAGGER_S = 0.13;
const SOCIAL_INTRO_STEP = 6;
const SOCIAL_STEP_FRACTION = 0.4;
const SCROLL_FADE_END = 0.7;
const SCROLL_LIFT_PX = -90;
const SCROLL_BLUR_PX = 10;
const CANVAS_FADE_S = 1.6;
/** Lite tier: let hydration + first paint settle before the (only) canvas boots. */
const LITE_SCENE_EXTRA_DELAY_MS = 700;
/** Phones keep ONE heavy canvas alive: the hero scene is torn down once it is this far (0.6 screens) from the viewport. */
const HERO_KEEP_ALIVE_MARGIN = '60% 0px 60% 0px';
const LETTER_STEP_S = 0.034;
const ACCENT_LINE_LEAD_S = 0.38;
const TILT_CONFIRM_MS = 2200;
const PRESS_SPRING = { type: 'spring', stiffness: 520, damping: 22, mass: 0.7 } as const;
const PRESS_SCALE = 0.93;
const HOVER_LIFT_PX = -2;

type DownloadIcon = 'resume' | 'portfolio';

const DOWNLOADS = [
  { href: '/files/resume.pdf', labelKey: 'hero.view_resume', icon: 'resume' },
  { href: '/files/portfolio.pdf', labelKey: 'hero.view_portfolio', icon: 'portfolio' },
] as const satisfies ReadonlyArray<{ href: string; labelKey: string; icon: DownloadIcon }>;

/** Stroke icons (24px grid): file-text for the resume, briefcase for the portfolio. */
function DownloadGlyph({ icon }: { icon: DownloadIcon }) {
  return (
    <svg
      className="h-[22px] w-[22px] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      {icon === 'resume' ? (
        <>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
        </>
      ) : (
        <>
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
        </>
      )}
    </svg>
  );
}

/** CSS-driven intro (see `hero-rise` / `hero-line` keyframes): visible without waiting for hydration. */
function introDelay(index: number): { animationDelay: string } {
  return { animationDelay: `${INTRO_DELAY_S + index * STAGGER_S}s` };
}

export default function Hero() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const [webGlFailed, setWebGlFailed] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  const handleUnavailable = useCallback(() => {
    setWebGlFailed(true);
    reportWebGlFailure();
  }, []);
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
  const tier = usePerfTier();
  const isFull = tier === 'full';

  // static fallback until we know motion is allowed (also covers SSR)
  const [canAnimate, setCanAnimate] = useState(false);
  useEffect(() => {
    setCanAnimate(prefersReducedMotion === false);
  }, [prefersReducedMotion]);
  const idleAfterLoad = useIdleAfterLoad(isFull ? 0 : LITE_SCENE_EXTRA_DELAY_MS);
  const isPhone = useIsPhone();
  const heroNear = useInView(sectionRef, { margin: HERO_KEEP_ALIVE_MARGIN });
  // full: desktop always renders, phones tear the scene down when far. lite: one canvas, only while near. minimal: never.
  const wantScene =
    canAnimate &&
    idleAfterLoad &&
    !webGlFailed &&
    tier !== 'minimal' &&
    (isFull ? (isPhone ? heroNear : true) : heroNear);
  const showScene = useCanvasSlot('hero', wantScene, isFull ? UNLIMITED_CANVASES : PHONE_CANVAS_LIMIT);
  // pause the hero's CSS loops (drift, pulse, scroll hint, css shapes) once it is scrolled away
  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      node.dataset.offscreen = String(!entry.isIntersecting);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const tiltEligible = Boolean(isPhone) && canAnimate && !webGlFailed && isFull;

  return (
    <section
      id="home"
      ref={sectionRef}
      className="relative isolate flex min-h-[100svh] items-end justify-center overflow-hidden bg-bg px-5 pb-[calc(env(safe-area-inset-bottom)+7.5rem)] pt-[calc(env(safe-area-inset-top)+6.5rem)] md:items-center md:px-12 md:pb-24 md:pt-32 [@media(max-height:520px)]:items-center [@media(max-height:520px)]:pb-16 [@media(max-height:520px)]:pt-24"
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

      {/* phones, no-WebGL / reduced-motion: a CSS-only "ribbon" glow so the upper half never looks empty */}
      <div aria-hidden="true" className="absolute inset-0 -z-20 overflow-hidden md:hidden">
        <div
          className="animate-hero-drift absolute -inset-[15%]"
          style={{
            background:
              'linear-gradient(158deg, transparent 18%, rgba(198,255,61,0.20) 30%, rgba(45,224,196,0.16) 40%, transparent 52%),' +
              'linear-gradient(152deg, transparent 38%, rgba(45,224,196,0.14) 50%, rgba(198,255,61,0.12) 58%, transparent 68%),' +
              'radial-gradient(45% 30% at 22% 24%, rgba(198,255,61,0.26), transparent 70%),' +
              'radial-gradient(40% 28% at 82% 34%, rgba(45,224,196,0.22), transparent 70%)',
            ...(isFull ? { filter: 'blur(14px)' } : {}),
          }}
        />
      </div>

      {isPhone && (webGlFailed || prefersReducedMotion === true || tier === 'minimal') && <HeroCssShapes />}

      {showScene && (
        <motion.div
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: sceneReady ? 1 : 0 }}
          transition={{ duration: CANVAS_FADE_S, ease: 'easeOut' }}
        >
          <RibbonScene lite={!isFull} onUnavailable={handleUnavailable} onReady={handleReady} />
        </motion.div>
      )}

      {tiltEligible && <TiltChip />}

      {/* legibility veil + seamless fade into next section (phones: weighted to the bottom-aligned copy) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-[5] md:hidden"
        style={{
          background:
            'radial-gradient(100% 48% at 50% 72%, rgba(5,7,10,0.9), transparent 86%),' +
            'linear-gradient(to bottom, transparent 75%, #05070A 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-[5] hidden md:block"
        style={{
          background:
            'radial-gradient(60% 50% at 50% 52%, rgba(5,7,10,0.78), transparent 80%),' +
            'linear-gradient(to bottom, transparent 70%, #05070A 100%)',
        }}
      />

      <motion.div
        style={isFull ? { opacity: contentOpacity, y: contentY, filter: contentBlur } : { opacity: contentOpacity, y: contentY }}
        className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center text-center"
      >
        <div className="flex w-full flex-col items-center">
          <div
            style={introDelay(0)}
            className="animate-hero-rise glass mb-6 inline-flex [@media(max-height:520px)]:hidden md:mb-8 items-center gap-2.5 rounded-full px-4 py-2 text-[12px] font-medium tracking-wide text-ink/80"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inset-0 animate-pulse-dot rounded-full bg-accent" />
              <span className="relative h-2 w-2 rounded-full bg-accent" />
            </span>
            {t('hero.status')}
          </div>

          <p
            style={introDelay(1)}
            className="animate-hero-rise mb-5 text-[12px] [@media(max-height:520px)]:hidden font-medium uppercase tracking-[0.32em] text-ink/65"
          >
            {t('hero.location')}
          </p>

          <h1
            aria-label={`${t('hero.headline_pre')} ${t('hero.headline_accent')}`}
            className="break-keep font-sans text-[clamp(1.9rem,9vw,6.5rem)] [@media(max-height:520px)]:text-[clamp(1.6rem,11vh,3.4rem)] font-semibold leading-[0.98] tracking-[-0.035em] text-ink"
          >
            <span className="block pb-[0.12em] md:overflow-hidden">
              <span className="block md:animate-hero-line" style={introDelay(2)}>
                <SplitText
                  text={t('hero.headline_pre')}
                  delayS={INTRO_DELAY_S + 2 * STAGGER_S}
                  stepS={LETTER_STEP_S}
                />
              </span>
            </span>
            <span className="-mb-[0.1em] block pb-[0.24em] md:overflow-hidden">
              <span
                className="serif-accent hero-split-accent text-gradient-accent block md:animate-hero-line"
                style={introDelay(3)}
              >
                <SplitText
                  text={t('hero.headline_accent')}
                  delayS={INTRO_DELAY_S + 2 * STAGGER_S + ACCENT_LINE_LEAD_S}
                  stepS={LETTER_STEP_S}
                  gradient
                />
              </span>
            </span>
          </h1>

          <p
            style={introDelay(4)}
            className="animate-hero-rise mt-7 max-w-xl break-keep text-[15px] leading-relaxed text-ink/80 md:text-[17px] [@media(max-height:520px)]:hidden"
          >
            {t('hero.tagline')}
          </p>

          <div
            style={introDelay(5)}
            className="animate-hero-rise mt-8 flex w-full items-stretch justify-center gap-3 sm:w-auto sm:items-center md:mt-10"
          >
            <motion.a
              href="#contact"
              whileTap={{ scale: PRESS_SCALE }}
              whileHover={{ y: HOVER_LIFT_PX }}
              transition={PRESS_SPRING}
              onClick={(event) => {
                event.preventDefault();
                haptic(HAPTIC_SELECT_MS);
                scrollToTarget('#contact');
              }}
              className="group inline-flex min-h-[3.25rem] flex-[1.25] items-center justify-center gap-2 rounded-full bg-accent px-5 py-3.5 text-[15px] font-semibold text-bg shadow-accent-glow sm:flex-none sm:px-7 sm:text-[14px]"
            >
              {t('hero.cta_primary')}
              <svg className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </motion.a>
            <motion.a
              href="#projects"
              whileTap={{ scale: PRESS_SCALE }}
              whileHover={{ y: HOVER_LIFT_PX }}
              transition={PRESS_SPRING}
              onClick={(event) => {
                event.preventDefault();
                haptic(HAPTIC_SELECT_MS);
                scrollToTarget('#projects');
              }}
              className="glass-strong inline-flex min-h-[3.25rem] flex-1 items-center justify-center rounded-full px-5 py-3.5 text-[15px] font-medium text-ink transition-colors duration-300 hover:border-accent/50 hover:text-accent sm:flex-none sm:px-7 sm:text-[14px]"
            >
              {t('hero.cta_secondary')}
            </motion.a>
          </div>

          <SocialRow
            className="mt-6 [@media(max-height:520px)]:hidden md:mt-7"
            itemClassName="animate-hero-rise"
            itemStyle={(index) => introDelay(SOCIAL_INTRO_STEP + index * SOCIAL_STEP_FRACTION)}
            extra={DOWNLOADS.map(({ href, labelKey, icon }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t(labelKey)}
                title={t(labelKey)}
                onClick={() => haptic()}
                className="glass press flex h-11 w-11 min-[390px]:h-12 min-[390px]:w-12 shrink-0 items-center justify-center rounded-full text-accent transition-[transform,box-shadow,border-color,background-color] duration-300 hover:-translate-y-1 hover:border-accent hover:bg-white/[0.08] hover:shadow-accent-glow active:translate-y-0 active:scale-90 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:w-auto sm:gap-2 sm:px-5"
              >
                <DownloadGlyph icon={icon} />
                <span className="hidden text-[13px] font-medium text-ink/85 sm:inline">{t(labelKey)}</span>
              </a>
            ))}
          />
        </div>
      </motion.div>

      {/* bottom bar: location · scroll hint */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: INTRO_DELAY_S + 1.4, duration: 1 }}
        className="absolute inset-x-5 bottom-[max(1.5rem,calc(env(safe-area-inset-bottom)+0.75rem))] z-10 flex items-end justify-between md:inset-x-12 md:bottom-7 md:grid md:grid-cols-[1fr_auto_1fr]"
      >
        <span className="hidden text-[11px] uppercase tracking-[0.28em] text-ink/40 md:block">
          Seoul — Korea
        </span>

        <div className="mx-auto flex flex-col items-center gap-3 md:mx-0 [@media(max-height:760px)]:invisible">
          <span className="text-[11px] uppercase tracking-[0.34em] text-ink/50">{t('hero.scroll')}</span>
          <span className="relative block h-10 w-px overflow-hidden bg-white/10">
            <span className="absolute inset-0 animate-scroll-hint bg-accent" />
          </span>
        </div>
      </motion.div>
    </section>
  );
}

/* ───────────────────────── "Tilt to explore" (iOS needs a tap for motion permission) ───────────────────────── */

function TiltChip() {
  const { t } = useLanguage();
  const permission = useTiltPermission(true);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (!confirmed) return undefined;
    const handle = window.setTimeout(() => setConfirmed(false), TILT_CONFIRM_MS);
    return () => window.clearTimeout(handle);
  }, [confirmed]);

  const handleTap = useCallback(async () => {
    haptic(HAPTIC_SELECT_MS);
    const result = await requestTilt();
    if (result === 'granted') setConfirmed(true);
  }, []);

  if (permission !== 'prompt' && !confirmed) return null;

  return (
    <motion.button
      type="button"
      onClick={handleTap}
      initial={{ opacity: 0, y: -10, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: INTRO_DELAY_S + 1.2, ...PRESS_SPRING }}
      whileTap={{ scale: PRESS_SCALE }}
      className="glass-strong absolute left-1/2 top-[calc(env(safe-area-inset-top)+5rem)] z-20 inline-flex min-h-11 -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-full px-4 text-[12px] font-medium tracking-wide text-ink/85 md:hidden"
    >
      <svg
        className="h-4 w-4 text-accent motion-safe:animate-tilt-wobble"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <rect x="7" y="3" width="10" height="18" rx="2.5" strokeWidth={1.8} />
        <path strokeLinecap="round" strokeWidth={1.8} d="M11 18h2" />
      </svg>
      {confirmed ? t('hero.tilt_on') : t('hero.tilt')}
    </motion.button>
  );
}
