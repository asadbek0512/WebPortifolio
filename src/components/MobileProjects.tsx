'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import type { MotionValue } from 'framer-motion';
import ProjectDevice from '@/components/ProjectDevice';
import ProjectSheet from '@/components/ProjectSheet';
import SocialIcon from '@/components/SocialIcons';
import TechMarquee from '@/components/TechMarquee';
import { useLanguage } from '@/contexts/LanguageContext';
import { SOCIAL_LINKS } from '@/data/contact';
import { usePerfTier } from '@/hooks/usePerfTier';
import { haptic, HAPTIC_SELECT_MS, HAPTIC_TAP_MS } from '@/lib/haptics';
import {
  DEVICE_PARALLAX_PX,
  GHOST_PARALLAX_PX,
  TEXT_PARALLAX_PX,
  buildStops,
  closeness,
  progressForScene,
  sceneDepth,
  trackHeightSvh,
} from '@/lib/projectsShowcase';
import type { ProjectView } from '@/lib/projectsShowcase';

const LIME = '#C6FF3D';
const TEAL_RGB: readonly [number, number, number] = [45, 224, 196];
const LIME_RGB: readonly [number, number, number] = [198, 255, 61];
const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const LETTER_STEP_S = 0.035;
const LETTER_DURATION_S = 0.9;
const LETTER_VIEW_AMOUNT = 0.5;
const LETTER_PERSPECTIVE_PX = 600;
const BUTTON_SPRING = { type: 'spring', stiffness: 520, damping: 24 } as const;
const MAGNET_SPRING = { stiffness: 320, damping: 18, mass: 0.5 };
const MAGNET_STRENGTH = 0.28;
const MAGNET_MAX_PX = 9;
const PRELOAD_RADIUS = 1;
const HUD_FADE_END = 0.6;
const JUMP_ALIGN_PX = 1;
const PARTICLE_COUNT = 14;
const PARTICLE_GOLDEN = 0.618;
const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
const SAFE_TOP = 'max(1rem, env(safe-area-inset-top))';
/** Navbar pill (~3.5rem) + gap, then the 2.75rem HUD row, then breathing room. */
const HUD_TOP = `calc(${SAFE_TOP} + 4.25rem)`;
const SCENE_TOP_PADDING = `calc(${SAFE_TOP} + 7.6rem)`;
/** The social dock hides while the stage is pinned (see `data-pj-active`), so the stage owns the full height. */
const SCENE_BOTTOM_PADDING = 'calc(max(0.75rem, env(safe-area-inset-bottom)) + 0.75rem)';
const STAGE_ACTIVE_ATTRIBUTE = 'pjActive';
const GITHUB_LINK = SOCIAL_LINKS.find((link) => link.id === 'github');

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const padIndex = (index: number): string => String(index + 1).padStart(2, '0');

function mixLime(amount: number): string {
  const channel = (i: number): number => Math.round(LIME_RGB[i] + (TEAL_RGB[i] - LIME_RGB[i]) * amount);
  return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
}

/* ───────────────────────── small building blocks ───────────────────────── */

function ArrowIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 17L17 7M9 7h8v8" />
    </svg>
  );
}

interface SplitLettersProps {
  text: string;
  startDelayS: number;
  /** Colour letters along lime → teal instead of ink. */
  gradient?: boolean;
  className?: string;
}

/** Letter-by-letter 3D flip-in when scrolled into view. Words stay unbreakable. */
function SplitLetters({ text, startDelayS, gradient = false, className }: SplitLettersProps) {
  const rich = usePerfTier() === 'full';
  const words = text.split(' ');
  const total = Math.max(text.replace(/ /g, '').length - 1, 1);
  let letterIndex = 0;
  return (
    <span aria-hidden="true" className={className}>
      {words.map((word, wordIndex) => (
        // eslint-disable-next-line react/no-array-index-key
        <span key={`${word}-${wordIndex}`}>
          <span className="inline-block whitespace-nowrap">
            {Array.from(word).map((char) => {
              const index = letterIndex;
              letterIndex += 1;
              return (
                <motion.span
                  // eslint-disable-next-line react/no-array-index-key
                  key={index}
                  className="inline-block"
                  style={gradient ? { color: mixLime(index / total) } : undefined}
                  initial={
                    rich
                      ? {
                          opacity: 0,
                          y: '0.7em',
                          rotateX: -80,
                          filter: 'blur(8px)',
                          transformPerspective: LETTER_PERSPECTIVE_PX,
                        }
                      : { opacity: 0, y: '0.5em' }
                  }
                  whileInView={rich ? { opacity: 1, y: '0em', rotateX: 0, filter: 'blur(0px)' } : { opacity: 1, y: '0em' }}
                  viewport={{ once: true, amount: LETTER_VIEW_AMOUNT }}
                  transition={{
                    duration: LETTER_DURATION_S,
                    ease: EASE_OUT_EXPO,
                    delay: startDelayS + index * LETTER_STEP_S,
                  }}
                >
                  {char}
                </motion.span>
              );
            })}
          </span>
          {wordIndex < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </span>
  );
}

interface ParallaxProps {
  pos?: MotionValue<number>;
  sceneIndex: number;
  px: number;
  axis?: 'x' | 'y';
  className?: string;
  children: ReactNode;
}

/** Inner depth layer: drifts against its scene as the scroll position moves past it. */
function Parallax({ pos, sceneIndex, px, axis = 'y', className, children }: ParallaxProps) {
  const fallback = useMotionValue(sceneIndex);
  const transform = useTransform(pos ?? fallback, (value) => {
    const shift = ((sceneIndex - value) * px).toFixed(1);
    return axis === 'y' ? `translate3d(0, ${shift}px, 0)` : `translate3d(${shift}px, 0, 0)`;
  });
  return (
    <motion.div className={className} style={{ transform }}>
      {children}
    </motion.div>
  );
}

interface LiveButtonProps {
  href: string;
  label: string;
}

/** Lime CTA: spring press, finger-follow "magnet" on the label, travelling shine, haptic tick. */
function LiveButton({ href, label }: LiveButtonProps) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, MAGNET_SPRING);
  const springY = useSpring(y, MAGNET_SPRING);

  const follow = (event: ReactPointerEvent<HTMLAnchorElement>): void => {
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    x.set(Math.max(-MAGNET_MAX_PX, Math.min(MAGNET_MAX_PX, dx * MAGNET_STRENGTH)));
    y.set(Math.max(-MAGNET_MAX_PX, Math.min(MAGNET_MAX_PX, dy * MAGNET_STRENGTH)));
  };
  const release = (): void => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      whileTap={{ scale: 0.93 }}
      transition={BUTTON_SPRING}
      onPointerDown={() => haptic(HAPTIC_SELECT_MS)}
      onPointerMove={follow}
      onPointerLeave={release}
      onPointerUp={release}
      onPointerCancel={release}
      className={`pj-cta group relative flex min-h-[3.5rem] min-w-0 flex-1 items-center justify-center overflow-hidden rounded-full bg-accent px-5 text-[13px] font-semibold uppercase tracking-[0.12em] text-background shadow-[0_10px_34px_-6px_rgba(198,255,61,0.55)] ${FOCUS_RING}`}
    >
      <motion.span style={{ x: springX, y: springY }} className="relative flex items-center gap-2">
        <span className="break-keep">{label}</span>
        <ArrowIcon />
      </motion.span>
      <span aria-hidden="true" className="pj-shine" />
    </motion.a>
  );
}

/* ───────────────────────── project chapter ───────────────────────── */

interface ChapterLabels {
  next: string;
  details: string;
  tech: string;
}

interface ChapterBodyProps {
  project: ProjectView;
  /** 0-based project number. */
  index: number;
  total: number;
  /** Scene index inside the stage (project index + 1). */
  sceneIndex: number;
  pos?: MotionValue<number>;
  active: boolean;
  loadImages: boolean;
  reduceMotion: boolean;
  labels: ChapterLabels;
  onDetails: (project: ProjectView) => void;
  /** Reduced-motion list: fixed-height hero instead of filling a 100svh scene. */
  flow?: boolean;
}

function ChapterBody({
  project,
  index,
  total,
  sceneIndex,
  pos,
  active,
  loadImages,
  reduceMotion,
  labels,
  onDetails,
  flow = false,
}: ChapterBodyProps) {
  const style = { '--pj-accent': project.accent } as CSSProperties;
  const heroHeight = project.device === 'phone' ? 'h-[min(96vw,25rem)]' : 'h-[min(62vw,16rem)]';

  return (
    <article
      aria-label={project.title}
      style={style}
      className={`relative flex flex-col ${flow ? 'gap-4' : 'h-full min-h-0 gap-3'}`}
    >
      <Parallax pos={pos} sceneIndex={sceneIndex} px={reduceMotion ? 0 : GHOST_PARALLAX_PX} axis="x" className="pointer-events-none absolute -right-2 top-[2%] z-0 select-none">
        <span aria-hidden="true" className="pj-ghost">
          {padIndex(index)}
        </span>
      </Parallax>

      <p className="relative z-10 flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-ink/70">
        <span className="font-mono text-accent">{padIndex(index)}</span>
        <span aria-hidden="true" className="h-px w-5 bg-white/25" />
        <span className="inline-flex min-w-0 items-center gap-2 rounded-full border border-white/12 bg-black/40 px-3 py-1.5">
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: project.accent, boxShadow: `0 0 10px ${project.accent}` }} />
          <span className="truncate break-keep">{project.category}</span>
        </span>
        <span className="ml-auto font-mono text-ink/40">
          {padIndex(index)}/{padIndex(total - 1)}
        </span>
      </p>

      <Parallax pos={pos} sceneIndex={sceneIndex} px={reduceMotion ? 0 : DEVICE_PARALLAX_PX} className={`relative z-10 flex min-h-0 flex-col ${flow ? heroHeight : 'flex-1'}`}>
        <ProjectDevice
          project={project}
          active={active}
          loadImages={loadImages}
          reduceMotion={reduceMotion}
          nextLabel={labels.next}
        />
      </Parallax>

      <Parallax pos={pos} sceneIndex={sceneIndex} px={reduceMotion ? 0 : TEXT_PARALLAX_PX} className="relative z-10 flex flex-col gap-3">
        <h3 className="pj-title serif-accent break-keep text-[clamp(2rem,min(11vw,5.4svh),3.3rem)] leading-[0.98]">{project.title}</h3>
        <p className="line-clamp-2 break-keep text-[14px] leading-snug text-ink/70 [@media(max-height:720px)]:line-clamp-1">{project.shortDesc}</p>
        <TechMarquee
          technologies={project.technologies}
          label={labels.tech}
          accent={project.accent}
          running={active}
          still={reduceMotion}
        />
        <div className="flex items-stretch gap-2.5 pt-1">
          <LiveButton href={project.url} label={project.liveLabel} />
          <button
            type="button"
            onClick={() => onDetails(project)}
            className={`flex min-h-[3.5rem] shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/18 bg-white/[0.07] px-5 text-[13px] font-semibold uppercase tracking-[0.1em] text-ink active:scale-[0.96] ${FOCUS_RING}`}
          >
            <span className="break-keep">{labels.details}</span>
            <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M5 15l7-7 7 7" />
            </svg>
          </button>
        </div>
      </Parallax>
    </article>
  );
}

/* ───────────────────────── intro + outro ───────────────────────── */

interface IntroProps {
  projects: readonly ProjectView[];
  onJump: (sceneIndex: number) => void;
}

function IntroScene({ projects, onJump }: IntroProps) {
  const { t } = useLanguage();
  const pre = t('projects.headline_pre');
  const accent = t('projects.headline_accent');
  return (
    <div className="relative flex h-full flex-col justify-center gap-6">
      <div aria-hidden="true" className="pj-orbit" />
      <p className="relative inline-flex w-fit items-center gap-2.5 rounded-full border border-white/12 bg-black/40 px-4 py-2 text-[12px] font-medium uppercase tracking-[0.28em] text-ink/75">
        <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(198,255,61,0.9)]" />
        {t('projects.eyebrow')}
      </p>
      <h2
        aria-label={`${pre} ${accent}`}
        className="relative break-keep text-[clamp(3.1rem,17vw,5.2rem)] font-semibold leading-[0.96] tracking-[-0.04em] text-ink"
      >
        <span className="block pb-[0.04em]">
          <SplitLetters text={pre} startDelayS={0.1} />
        </span>
        <span className="serif-accent block pb-[0.18em] pr-[0.1em] font-normal tracking-[-0.01em]">
          <SplitLetters text={accent} startDelayS={0.1 + pre.length * LETTER_STEP_S} gradient />
        </span>
      </h2>
      <p className="relative max-w-[30ch] break-keep text-[15px] leading-relaxed text-ink/65">{t('projects.intro_sub')}</p>
      <ul className="relative grid grid-cols-2 gap-2" aria-label={t('projects.nav_label')}>
        {projects.map((project, index) => (
          <li key={project.id}>
            <button
              type="button"
              onClick={() => onJump(index + 1)}
              aria-label={`${t('projects.project_nav')}: ${project.title}`}
              className={`flex min-h-11 w-full items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.05] px-3.5 text-left text-[13px] font-medium text-ink/85 active:scale-[0.97] ${FOCUS_RING}`}
            >
              <span className="font-mono text-[11px]" style={{ color: project.accent }}>
                {padIndex(index)}
              </span>
              <span className="truncate">{project.title}</span>
            </button>
          </li>
        ))}
      </ul>
      <p aria-hidden="true" className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 text-[11px] uppercase tracking-[0.28em] text-ink/45 [@media(max-height:760px)]:hidden">
        {t('projects.scroll_hint')}
        <span className="relative h-9 w-px overflow-hidden bg-white/10">
          <span className="absolute inset-x-0 top-0 h-full animate-scroll-hint bg-accent" />
        </span>
      </p>
    </div>
  );
}

function OutroScene() {
  const { t } = useLanguage();
  const pre = t('projects.outro_pre');
  const accent = t('projects.outro_accent');
  if (!GITHUB_LINK) return null;
  return (
    <div className="flex h-full flex-col justify-center">
      <div
        className="conic-m shrink-0 rounded-[2rem] p-6 shadow-[0_30px_80px_rgba(0,0,0,0.6)] [@media(max-height:720px)]:p-5"
        style={{ '--conic-fill': '#0a0e14' } as CSSProperties}
      >
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.08] text-ink">
          <SocialIcon id="github" className="h-7 w-7" />
        </span>
        <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.28em] text-accent">{t('projects.outro_eyebrow')}</p>
        <h3 className="break-keep text-[clamp(2.2rem,11vw,3.2rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-ink">
          {pre} <span className="serif-accent text-gradient-accent font-normal">{accent}</span>
        </h3>
        <p className="mt-3 break-keep text-[15px] leading-relaxed text-ink/65 [@media(max-height:720px)]:hidden">{t('projects.outro_body')}</p>
        <div className="mt-6 flex flex-col gap-2.5">
          <a
            href={GITHUB_LINK.href}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={() => haptic(HAPTIC_SELECT_MS)}
            className={`pj-cta relative flex min-h-[3.5rem] items-center justify-center gap-2 overflow-hidden rounded-full bg-accent px-6 text-[13px] font-semibold uppercase tracking-[0.12em] text-background active:scale-[0.96] ${FOCUS_RING}`}
          >
            <span className="break-keep">{t('projects.outro_cta')}</span>
            <ArrowIcon />
            <span aria-hidden="true" className="pj-shine" />
          </a>
          <a
            href="#contact"
            className={`flex min-h-[3.25rem] items-center justify-center rounded-full border border-white/18 bg-white/[0.06] px-6 text-[13px] font-semibold uppercase tracking-[0.12em] text-ink active:scale-[0.96] ${FOCUS_RING}`}
          >
            <span className="break-keep">{t('hero.cta_primary')}</span>
          </a>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── stage plumbing ───────────────────────── */

interface SceneShellProps {
  pos: MotionValue<number>;
  index: number;
  activeScene: number;
  lowTier: boolean;
  onFocusScene: (index: number) => void;
  children: ReactNode;
}

/** One 100svh "card" of the deck: peels away / rises in with 3D depth as `pos` passes its index. */
function SceneShell({ pos, index, activeScene, lowTier, onFocusScene, children }: SceneShellProps) {
  const transform = useTransform(pos, (value) => sceneDepth(index - value).transform);
  const opacity = useTransform(pos, (value) => sceneDepth(index - value).opacity);
  const filter = useTransform(pos, (value) => {
    const blur = sceneDepth(index - value).blurPx;
    return lowTier || blur < 0.4 ? 'none' : `blur(${blur.toFixed(1)}px)`;
  });
  const isActive = index === activeScene;
  const isNear = Math.abs(index - activeScene) <= 1;
  return (
    <motion.div
      data-active={isActive}
      onFocusCapture={() => onFocusScene(index)}
      style={{ transform, opacity, filter, willChange: isNear ? 'transform, opacity' : 'auto' }}
      className={`pj-scene absolute inset-0 px-5 ${isActive ? 'pointer-events-auto' : 'pointer-events-none'}`}
    >
      <div className="h-full" style={{ paddingTop: SCENE_TOP_PADDING, paddingBottom: SCENE_BOTTOM_PADDING }}>
        {children}
      </div>
    </motion.div>
  );
}

function Glow({ pos, index, color }: { pos: MotionValue<number>; index: number; color: string }) {
  const opacity = useTransform(pos, (value) => closeness(index - value));
  return (
    <motion.div
      aria-hidden="true"
      className="absolute inset-0"
      style={{
        opacity,
        background:
          `radial-gradient(70% 42% at 85% 18%, ${color}38, transparent 70%),` +
          `radial-gradient(60% 38% at 8% 78%, ${color}26, transparent 72%)`,
      }}
    />
  );
}

function Particles() {
  const dots = useMemo(
    () =>
      Array.from({ length: PARTICLE_COUNT }, (_, i) => {
        const seed = (i + 1) * PARTICLE_GOLDEN;
        const fraction = (value: number): number => value - Math.floor(value);
        return {
          left: `${(fraction(seed) * 100).toFixed(1)}%`,
          top: `${(fraction(seed * 3.7 + 0.2) * 100).toFixed(1)}%`,
          size: 2 + Math.round(fraction(seed * 5.1) * 3),
          duration: 9 + Math.round(fraction(seed * 7.3) * 8),
          delay: -Math.round(fraction(seed * 2.9) * 12),
        };
      }),
    [],
  );
  return (
    <div aria-hidden="true" className="pj-particles pointer-events-none absolute inset-0">
      {dots.map((dot) => (
        <span
          key={dot.left + dot.top}
          className="pj-particle"
          style={{
            left: dot.left,
            top: dot.top,
            width: dot.size,
            height: dot.size,
            animationDuration: `${dot.duration}s`,
            animationDelay: `${dot.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

interface SegmentProps {
  pos: MotionValue<number>;
  sceneIndex: number;
  title: string;
  current: boolean;
  label: string;
  onJump: (sceneIndex: number) => void;
}

function Segment({ pos, sceneIndex, title, current, label, onJump }: SegmentProps) {
  const scaleX = useTransform(pos, (value) => clamp01(value - (sceneIndex - 1)));
  return (
    <button
      type="button"
      onClick={() => onJump(sceneIndex)}
      aria-label={`${label}: ${title}`}
      aria-current={current ? 'true' : undefined}
      className={`group flex h-11 min-w-0 flex-1 items-center ${FOCUS_RING}`}
    >
      <span className="relative block h-[3px] w-full overflow-hidden rounded-full bg-white/15">
        <motion.span
          className="absolute inset-0 origin-left rounded-full bg-accent shadow-[0_0_10px_rgba(198,255,61,0.8)]"
          style={{ scaleX }}
        />
      </span>
    </button>
  );
}

const RING_RADIUS = 15;
const RING_SIZE = 38;
const RING_STROKE = 2.5;

interface HudProps {
  pos: MotionValue<number>;
  projects: readonly ProjectView[];
  activeScene: number;
  navLabel: string;
  groupLabel: string;
  onJump: (sceneIndex: number) => void;
}

/** Counter ring + "stories" progress segments. Doubles as chapter navigation (44px targets). */
function Hud({ pos, projects, activeScene, navLabel, groupLabel, onJump }: HudProps) {
  const opacity = useTransform(pos, [0, HUD_FADE_END], [0, 1]);
  const pathLength = useTransform(pos, [0, projects.length + 1], [0, 1]);
  const shown = Math.min(Math.max(activeScene, 1), projects.length);
  const visible = activeScene >= 1;
  return (
    <motion.nav
      aria-label={navLabel}
      style={{ opacity, top: HUD_TOP }}
      className={`absolute inset-x-5 z-20 flex items-center gap-3 ${visible ? 'pointer-events-auto' : 'pointer-events-none'}`}
    >
      <span aria-hidden="true" className="relative flex shrink-0 items-center justify-center" style={{ width: RING_SIZE, height: RING_SIZE }}>
        <svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} className="-rotate-90">
          <circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_RADIUS} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={RING_STROKE} />
          <motion.circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            fill="none"
            stroke={LIME}
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            style={{ pathLength }}
          />
        </svg>
        <span className="absolute font-mono text-[11px] font-semibold tabular-nums text-ink">{padIndex(shown - 1)}</span>
      </span>
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        {projects.map((project, index) => (
          <Segment
            key={project.id}
            pos={pos}
            sceneIndex={index + 1}
            title={project.title}
            current={activeScene === index + 1}
            label={groupLabel}
            onJump={onJump}
          />
        ))}
      </div>
    </motion.nav>
  );
}

/* ───────────────────────── pinned (scroll-driven) showcase ───────────────────────── */

interface ShowcaseProps {
  projects: readonly ProjectView[];
  onDetails: (project: ProjectView) => void;
  labels: ChapterLabels & { nav: string; group: string };
}

function PinnedShowcase({ projects, onDetails, labels }: ShowcaseProps) {
  const sceneCount = projects.length + 2;
  const stops = useMemo(() => buildStops(sceneCount), [sceneCount]);
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const loadedRef = useRef<Set<number>>(new Set());
  const lastActiveRef = useRef<number | null>(null);
  // lite tier (phones): transform / opacity only — no blur, particles or grain
  const lowTier = usePerfTier() !== 'full';
  const [activeScene, setActiveScene] = useState(0);

  const { scrollYProgress } = useScroll({ target: trackRef, offset: ['start start', 'end end'] });
  const pos = useTransform(scrollYProgress, stops.progress, stops.position);

  const syncActive = useCallback(
    (value: number) => {
      const next = Math.min(sceneCount - 1, Math.max(0, Math.round(value)));
      setActiveScene((previous) => (previous === next ? previous : next));
    },
    [sceneCount],
  );
  useMotionValueEvent(pos, 'change', syncActive);
  useEffect(() => {
    syncActive(pos.get());
  }, [pos, syncActive]);

  // soft tick whenever a new chapter takes the front
  useEffect(() => {
    if (lastActiveRef.current !== null && lastActiveRef.current !== activeScene) haptic(HAPTIC_TAP_MS);
    lastActiveRef.current = activeScene;
  }, [activeScene]);

  const jumpTo = useCallback(
    (sceneIndex: number, smooth: boolean) => {
      const track = trackRef.current;
      const stage = stageRef.current;
      if (!track || !stage) return;
      const top = track.getBoundingClientRect().top + window.scrollY;
      const span = track.offsetHeight - stage.offsetHeight;
      window.scrollTo({
        top: Math.round(top + span * progressForScene(sceneIndex, stops)) + JUMP_ALIGN_PX,
        behavior: smooth ? 'smooth' : 'auto',
      });
    },
    [stops],
  );
  const handleJump = useCallback((sceneIndex: number) => jumpTo(sceneIndex, true), [jumpTo]);
  // keyboard focus on a link in a hidden chapter brings that chapter to the front
  const handleFocusScene = useCallback(
    (sceneIndex: number) => {
      if (sceneIndex !== activeScene) jumpTo(sceneIndex, false);
    },
    [activeScene, jumpTo],
  );

  const shouldLoad = (sceneIndex: number): boolean => {
    if (Math.abs(sceneIndex - activeScene) <= PRELOAD_RADIUS) loadedRef.current.add(sceneIndex);
    return loadedRef.current.has(sceneIndex);
  };

  // tell the page chrome (social dock) that the full-screen stage is on screen
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const root = document.documentElement;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) root.dataset[STAGE_ACTIVE_ATTRIBUTE] = 'true';
      else delete root.dataset[STAGE_ACTIVE_ATTRIBUTE];
    });
    observer.observe(stage);
    return () => {
      observer.disconnect();
      delete root.dataset[STAGE_ACTIVE_ATTRIBUTE];
    };
  }, []);

  const accents = useMemo(() => [LIME, ...projects.map((project) => project.accent), LIME], [projects]);

  return (
    <div ref={trackRef} className="relative bg-background" style={{ height: `${trackHeightSvh(sceneCount)}svh` }}>
      <div ref={stageRef} className="pj-stage sticky top-0 overflow-clip bg-background">
        {/* atmosphere: per-chapter aurora that cross-fades, drifting particles, film grain */}
        {accents.map((color, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <Glow key={index} pos={pos} index={index} color={color} />
        ))}
        {!lowTier && (
          <div className="pj-particles-tint absolute inset-0" style={{ color: accents[activeScene] }}>
            <Particles />
          </div>
        )}
        <div aria-hidden="true" className="pj-grain pointer-events-none absolute inset-0" />

        <div className="pj-persp absolute inset-0">
          <SceneShell pos={pos} index={0} activeScene={activeScene} lowTier={lowTier} onFocusScene={handleFocusScene}>
            <IntroScene projects={projects} onJump={handleJump} />
          </SceneShell>
        </div>

        <ol className="absolute inset-0 m-0 list-none p-0">
          {projects.map((project, index) => {
            const sceneIndex = index + 1;
            return (
              <li key={project.id} className="pj-persp absolute inset-0">
                <SceneShell
                  pos={pos}
                  index={sceneIndex}
                  activeScene={activeScene}
                  lowTier={lowTier}
                  onFocusScene={handleFocusScene}
                >
                  <ChapterBody
                    project={project}
                    index={index}
                    total={projects.length}
                    sceneIndex={sceneIndex}
                    pos={pos}
                    active={activeScene === sceneIndex}
                    loadImages={shouldLoad(sceneIndex)}
                    reduceMotion={false}
                    labels={labels}
                    onDetails={onDetails}
                  />
                </SceneShell>
              </li>
            );
          })}
        </ol>

        <div className="pj-persp absolute inset-0">
          <SceneShell
            pos={pos}
            index={sceneCount - 1}
            activeScene={activeScene}
            lowTier={lowTier}
            onFocusScene={handleFocusScene}
          >
            <OutroScene />
          </SceneShell>
        </div>

        <Hud
          pos={pos}
          projects={projects}
          activeScene={activeScene}
          navLabel={labels.nav}
          groupLabel={labels.group}
          onJump={handleJump}
        />
      </div>
    </div>
  );
}

/* ───────────────────────── reduced motion: plain stacked cards ───────────────────────── */

function StaticShowcase({ projects, onDetails, labels }: ShowcaseProps) {
  const { t } = useLanguage();
  return (
    <div className="relative px-5 pb-16 pt-24">
      <p className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-white/12 bg-black/40 px-4 py-2 text-[12px] font-medium uppercase tracking-[0.28em] text-ink/75">
        <span className="h-1.5 w-1.5 rounded-full bg-accent" />
        {t('projects.eyebrow')}
      </p>
      <h2 className="break-keep text-[clamp(2.6rem,13vw,4rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink">
        {t('projects.headline_pre')} <span className="serif-accent text-gradient-accent font-normal">{t('projects.headline_accent')}</span>
      </h2>
      <ol className="mt-10 flex list-none flex-col gap-8 p-0">
        {projects.map((project, index) => (
          <li key={project.id} className="overflow-hidden rounded-[2rem] border border-white/10 bg-[#0a0e14] p-5">
            <ChapterBody
              project={project}
              index={index}
              total={projects.length}
              sceneIndex={index + 1}
              active={false}
              loadImages
              reduceMotion
              labels={labels}
              onDetails={onDetails}
              flow
            />
          </li>
        ))}
      </ol>
      <div className="mt-8">
        <OutroScene />
      </div>
    </div>
  );
}

/* ───────────────────────── entry ───────────────────────── */

interface MobileProjectsProps {
  projects: readonly ProjectView[];
  reduceMotion: boolean;
}

/**
 * Phone "Selected projects": a pinned, scroll-driven deck of full-screen chapters (intro → one per
 * project → GitHub finale). Reduced motion gets plain stacked cards.
 */
export default function MobileProjects({ projects, reduceMotion }: MobileProjectsProps) {
  const { t } = useLanguage();
  const [sheetProject, setSheetProject] = useState<ProjectView | null>(null);
  const closeSheet = useCallback(() => setSheetProject(null), []);

  const labels = {
    next: t('projects.next_shot'),
    details: t('projects.details'),
    tech: t('projects.tech_label'),
    nav: t('projects.nav_label'),
    group: t('projects.project_nav'),
  };

  return (
    <>
      {reduceMotion ? (
        <StaticShowcase projects={projects} onDetails={setSheetProject} labels={labels} />
      ) : (
        <PinnedShowcase projects={projects} onDetails={setSheetProject} labels={labels} />
      )}
      <ProjectSheet
        project={sheetProject}
        closeLabel={t('projects.close')}
        techLabel={t('projects.tech_label')}
        onClose={closeSheet}
      />
    </>
  );
}
