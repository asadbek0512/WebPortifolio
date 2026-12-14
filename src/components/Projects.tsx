'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import type { Variants } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { useLanguage } from '@/contexts/LanguageContext';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { haptic, HAPTIC_TAP_MS } from '@/lib/haptics';
import { PROJECTS } from '@/data/projects';
import type { ProjectData } from '@/data/projects';
import { activeProjectIndex, progressForProject } from '@/lib/projectsTimeline';
import type { SceneProject } from '@/components/ProjectsScene';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

const ProjectsScene = dynamic(() => import('@/components/ProjectsScene'), { ssr: false });

const DESKTOP_QUERY = '(min-width: 768px)';
const NEAR_VIEWPORT_MARGIN = '240px 0px 240px 0px';
const CANVAS_FADE_S = 1.2;
const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const REVEAL_DURATION_S = 0.9;
const STAGGER_S = 0.12;
const PANEL_IN_S = 0.7;
const PANEL_IN_DELAY_S = 0.12;
const PANEL_OUT_S = 0.3;
const PANEL_RISE_PX = 28;
const CARD_RISE_PX = 36;
const LINE_EXTRA_S = 0.2;
/** Scroll length of the pinned section, in viewport heights per project-to-project gap. */
const PIN_VH_PER_GAP = 1;
const HINT_HIDE_PROGRESS = 0.02;
const JUMP_DURATION_S = 1.1;
const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

interface ProjectView extends ProjectData {
  shortDesc: string;
  fullDesc: string;
  liveLabel: string;
}

type GalleryMode = 'pending' | 'pinned' | 'stack';

const SCENE_PROJECTS: readonly SceneProject[] = PROJECTS.map((project) => ({
  id: project.id,
  title: project.title,
  image: project.images[0],
  fit: project.imageFit,
  tint: project.tint,
}));

const padIndex = (index: number): string => String(index + 1).padStart(2, '0');

/* ───────────────────────── shared bits ───────────────────────── */

const headerVariants: Variants = {
  hidden: { opacity: 0, y: 28, filter: 'blur(8px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: REVEAL_DURATION_S, ease: EASE_OUT_EXPO },
  },
};

const lineVariants: Variants = {
  hidden: { y: '110%' },
  visible: { y: '0%', transition: { duration: REVEAL_DURATION_S + LINE_EXTRA_S, ease: EASE_OUT_EXPO } },
};

const cardVariants: Variants = {
  hidden: { opacity: 0, y: CARD_RISE_PX },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: REVEAL_DURATION_S, ease: EASE_OUT_EXPO },
  },
};

const panelVariants: Variants = {
  out: {
    opacity: 0,
    y: PANEL_RISE_PX,
    transition: { duration: PANEL_OUT_S, ease: 'easeIn' },
  },
  in: {
    opacity: 1,
    y: 0,
    transition: { duration: PANEL_IN_S, delay: PANEL_IN_DELAY_S, ease: EASE_OUT_EXPO },
  },
};

function ArrowIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 17L17 7M9 7h8v8" />
    </svg>
  );
}

interface SectionHeaderProps {
  eyebrow: string;
  pre: string;
  accent: string;
  compact?: boolean;
}

function SectionHeader({ eyebrow, pre, accent, compact = false }: SectionHeaderProps) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-80px' }}
      transition={{ staggerChildren: STAGGER_S }}
    >
      <motion.p
        variants={headerVariants}
        className="glass mb-5 inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-[12px] font-medium uppercase tracking-[0.28em] text-ink/75"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(198,255,61,0.9)]" />
        {eyebrow}
      </motion.p>
      <h2
        className={`font-semibold leading-[1.02] tracking-[-0.035em] text-ink ${
          compact ? 'text-[clamp(1.8rem,3.4vw,3rem)]' : 'text-[clamp(2.2rem,6vw,4.6rem)]'
        }`}
      >
        <span className="block overflow-hidden pb-[0.1em]">
          <motion.span className="block" variants={lineVariants}>
            {pre}
          </motion.span>
        </span>
        <span className="-mb-[0.12em] block overflow-hidden pb-[0.26em]">
          <motion.span className="serif-accent text-gradient-accent block" variants={lineVariants}>
            {accent}
          </motion.span>
        </span>
      </h2>
    </motion.div>
  );
}

interface TechChipsProps {
  technologies: readonly string[];
  label: string;
}

function TechChips({ technologies, label }: TechChipsProps) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-2">
      {technologies.map((tech) => (
        <li
          key={tech}
          className="glass rounded-full px-3 py-1 text-[12px] font-medium tracking-wide text-ink/80"
        >
          {tech}
        </li>
      ))}
    </ul>
  );
}

interface ProjectLinksProps {
  project: ProjectView;
  sourceLabel: string;
  onFocus?: () => void;
  size: 'panel' | 'card';
}

function ProjectLinks({ project, sourceLabel, onFocus, size }: ProjectLinksProps) {
  const sizing =
    size === 'card'
      ? 'min-h-[3.25rem] flex-1 justify-center px-6 text-[13px] active:scale-[0.97] md:min-h-12 md:flex-none md:justify-start'
      : 'min-h-11 px-5 text-[12px]';
  return (
    <div className="flex flex-wrap items-center gap-3">
      <a
        href={project.url}
        target="_blank"
        rel="noopener noreferrer"
        onFocus={onFocus}
        className={`group inline-flex items-center gap-2 rounded-full bg-accent font-semibold uppercase tracking-[0.14em] text-background transition-shadow duration-300 hover:shadow-accent-glow ${sizing} ${FOCUS_RING}`}
      >
        {project.liveLabel}
        <span className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
          <ArrowIcon />
        </span>
      </a>
      {project.sourceUrl && (
        <a
          href={project.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          onFocus={onFocus}
          className={`glass inline-flex items-center gap-2 rounded-full font-semibold uppercase tracking-[0.14em] text-ink/85 transition-colors duration-300 hover:border-accent/60 hover:text-ink ${sizing} ${FOCUS_RING}`}
        >
          {sourceLabel}
        </a>
      )}
    </div>
  );
}

/* ───────────────────────── root ───────────────────────── */

export default function Projects() {
  const { t } = useLanguage();
  const prefersReducedMotion = useReducedMotion();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [webGlFailed, setWebGlFailed] = useState(false);

  let mode: GalleryMode = 'pending';
  if (isDesktop !== null && prefersReducedMotion !== null) {
    mode = isDesktop && !prefersReducedMotion && !webGlFailed ? 'pinned' : 'stack';
  }

  const projects: ProjectView[] = PROJECTS.map((project) => ({
    ...project,
    shortDesc: t(`projects.${project.id}.shortDesc`),
    fullDesc: t(`projects.${project.id}.fullDesc`),
    liveLabel: t(project.liveLabelKey),
  }));

  const handleUnavailable = useCallback(() => setWebGlFailed(true), []);

  const labels = {
    eyebrow: t('projects.eyebrow'),
    pre: t('projects.headline_pre'),
    accent: t('projects.headline_accent'),
    source: t('projects.source'),
    techLabel: t('projects.tech_label'),
  };

  return (
    <section id="projects" aria-label={t('projects.title')} className="relative font-sans">
      {mode === 'pending' && (
        <>
          <div aria-hidden="true" className="min-h-screen" />
          <ol className="sr-only">
            {projects.map((project) => (
              <li key={project.id}>
                <h3>{project.title}</h3>
                <p>{project.shortDesc}</p>
                <a href={project.url}>{project.liveLabel}</a>
              </li>
            ))}
          </ol>
        </>
      )}
      {mode === 'pinned' && (
        <PinnedGallery projects={projects} labels={labels} onUnavailable={handleUnavailable} />
      )}
      {mode === 'stack' && (
        <ProjectsStack projects={projects} labels={labels} reduceMotion={Boolean(prefersReducedMotion)} />
      )}
    </section>
  );
}

interface GalleryLabels {
  eyebrow: string;
  pre: string;
  accent: string;
  source: string;
  techLabel: string;
}

/* ───────────────────────── pinned 3D gallery (desktop) ───────────────────────── */

interface PinnedGalleryProps {
  projects: readonly ProjectView[];
  labels: GalleryLabels;
  onUnavailable: () => void;
}

function PinnedGallery({ projects, labels, onUnavailable }: PinnedGalleryProps) {
  const { t } = useLanguage();
  const stageRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef(0);
  const triggerRef = useRef<ScrollTrigger | null>(null);
  const activeRef = useRef(0);
  const count = projects.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [hintVisible, setHintVisible] = useState(true);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneRequested, setSceneRequested] = useState(false);

  const nearViewport = useInView(stageRef, { margin: NEAR_VIEWPORT_MARGIN });
  useEffect(() => {
    if (nearViewport) setSceneRequested(true);
  }, [nearViewport]);

  // pin + progress; layout effect so the pin-spacer is reverted before React removes the DOM
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const gaps = Math.max(1, count - 1);

    const sync = (self: ScrollTrigger): void => {
      const progress = self.progress;
      progressRef.current = progress;
      if (barRef.current) barRef.current.style.transform = `scaleY(${progress})`;
      const index = activeProjectIndex(progress, count);
      activeRef.current = index;
      setActiveIndex(index);
      setHintVisible(progress < HINT_HIDE_PROGRESS);
    };

    const trigger = ScrollTrigger.create({
      trigger: stage,
      start: 'top top',
      end: () => `+=${Math.round(window.innerHeight * gaps * PIN_VH_PER_GAP)}`,
      pin: true,
      pinSpacing: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: sync,
      onRefresh: sync,
    });
    triggerRef.current = trigger;

    return () => {
      triggerRef.current = null;
      gsap.killTweensOf(window);
      trigger.kill(true); // revert pin styles + remove the pin-spacer
      // sections below changed height: let every other trigger re-measure
      requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  }, [count]);

  const getProgress = useCallback(() => progressRef.current, []);
  const handleReady = useCallback(() => setSceneReady(true), []);

  const goTo = useCallback(
    (index: number) => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const y = trigger.start + progressForProject(index, count) * (trigger.end - trigger.start);
      gsap.to(window, {
        scrollTo: { y, autoKill: true },
        duration: JUMP_DURATION_S,
        ease: 'power3.inOut',
        overwrite: true,
      });
    },
    [count],
  );

  // keyboard users tabbing into a hidden project's links bring that project into focus
  const handleLinkFocus = useCallback(
    (index: number) => {
      if (index !== activeRef.current) goTo(index);
    },
    [goTo],
  );

  const total = padIndex(count - 1);

  return (
    <div ref={stageRef} className="relative h-screen w-full overflow-hidden bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(48% 55% at 72% 50%, rgba(198,255,61,0.09), transparent 70%),' +
            'radial-gradient(40% 40% at 8% 90%, rgba(45,224,196,0.07), transparent 70%)',
        }}
      />

      {sceneRequested && (
        <motion.div
          aria-hidden="true"
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: sceneReady ? 1 : 0 }}
          transition={{ duration: CANVAS_FADE_S, ease: 'easeOut' }}
        >
          <ProjectsScene
            projects={SCENE_PROJECTS}
            active={nearViewport}
            getProgress={getProgress}
            onUnavailable={onUnavailable}
            onReady={handleReady}
          />
        </motion.div>
      )}

      {/* blend into neighbouring sections */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-background to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-background to-transparent"
      />

      <div className="pointer-events-none absolute inset-0 mx-auto max-w-[96rem]">
        <div className="absolute left-6 top-24 lg:left-12">
          <SectionHeader eyebrow={labels.eyebrow} pre={labels.pre} accent={labels.accent} compact />
        </div>

        {/* every project is real, focusable HTML; only the active one is visible */}
        <ol className="absolute bottom-16 left-6 grid w-[min(34rem,46vw)] lg:bottom-20 lg:left-12">
          {projects.map((project, index) => {
            const isActive = index === activeIndex;
            return (
              <li
                key={project.id}
                className={`col-start-1 row-start-1 self-end ${isActive ? 'pointer-events-auto' : ''}`}
              >
                <motion.article
                  aria-label={project.title}
                  variants={panelVariants}
                  initial={false}
                  animate={isActive ? 'in' : 'out'}
                  className="glass-strong rounded-[2rem] p-6 lg:p-8"
                >
                  <p className="mb-3 flex items-center gap-3 text-[12px] font-medium uppercase tracking-[0.28em] text-ink/55">
                    <span className="text-accent">{padIndex(index)}</span>
                    <span className="h-px w-8 bg-white/20" />
                    <span>{padIndex(count - 1)}</span>
                  </p>
                  <h3 className="serif-accent text-gradient-accent pb-1 text-[clamp(2.6rem,5vw,4.6rem)] leading-[0.98]">
                    {project.title}
                  </h3>
                  <p className="mt-4 text-[15px] leading-relaxed text-ink/70">{project.shortDesc}</p>
                  <p className="sr-only">{project.fullDesc}</p>
                  <div className="mt-5">
                    <TechChips technologies={project.technologies} label={labels.techLabel} />
                  </div>
                  <div className="mt-6">
                    <ProjectLinks
                      project={project}
                      sourceLabel={labels.source}
                      onFocus={() => handleLinkFocus(index)}
                      size="panel"
                    />
                  </div>
                </motion.article>
              </li>
            );
          })}
        </ol>

        {/* progress indicator */}
        <div className="absolute bottom-16 right-6 flex items-end gap-5 lg:bottom-20 lg:right-12">
          <p
            aria-hidden="true"
            className="flex items-baseline gap-2 font-semibold tabular-nums tracking-tight text-ink"
          >
            <span className="text-[clamp(2.4rem,4vw,3.6rem)] leading-none">{padIndex(activeIndex)}</span>
            <span className="text-[14px] text-ink/40">/ {padIndex(count - 1)}</span>
          </p>
        </div>

        <nav
          aria-label={t('projects.nav_label')}
          className="pointer-events-auto absolute right-5 top-1/2 flex -translate-y-1/2 items-center gap-3 lg:right-10"
        >
          <ul className="flex flex-col items-center gap-2">
            {projects.map((project, index) => (
              <li key={project.id}>
                <button
                  type="button"
                  onClick={() => goTo(index)}
                  aria-label={`${t('projects.project_nav')}: ${project.title} (${padIndex(index)} / ${total})`}
                  aria-current={index === activeIndex ? 'true' : undefined}
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums transition-all duration-300 ${FOCUS_RING} ${
                    index === activeIndex
                      ? 'bg-accent text-background shadow-accent-glow'
                      : 'glass text-ink/60 hover:text-ink'
                  }`}
                >
                  {padIndex(index)}
                </button>
              </li>
            ))}
          </ul>
          <span aria-hidden="true" className="relative h-40 w-px overflow-hidden bg-white/10">
            <span
              ref={barRef}
              className="absolute inset-0 origin-top bg-accent shadow-[0_0_10px_rgba(198,255,61,0.8)]"
              style={{ transform: 'scaleY(0)' }}
            />
          </span>
        </nav>

        {/* scroll hint */}
        <motion.p
          aria-hidden="true"
          animate={{ opacity: hintVisible ? 1 : 0 }}
          transition={{ duration: 0.5 }}
          className="absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3 text-[11px] uppercase tracking-[0.28em] text-ink/50"
        >
          {t('projects.scroll_hint')}
          <span className="relative h-10 w-px overflow-hidden bg-white/10">
            <span className="absolute inset-x-0 top-0 h-full animate-scroll-hint bg-accent" />
          </span>
        </motion.p>
      </div>
    </div>
  );
}

/* ───────────────────────── stack fallback (mobile / reduced motion / no WebGL) ───────────────────────── */

/** Cards narrower than the viewport so the next one peeks in and invites a swipe. */
const RAIL_CARD_WIDTH = 'w-[72vw] max-w-[22rem]';
const RAIL_PARALLAX_PERCENT = 12;
const RAIL_IMAGE_SCALE = 1.16;
const CARD_VIEW_AMOUNT = 0.05;
/** Cover-flow: farthest cards stop receding past this normalised distance from the rail centre. */
const COVERFLOW_MAX_DEPTH = 1.4;
const COVERFLOW_Z_BASE = 20;
const COVERFLOW_Z_STEP = 6;

interface ProjectsStackProps {
  projects: readonly ProjectView[];
  labels: GalleryLabels;
  reduceMotion: boolean;
}

/**
 * Phones: horizontal scroll-snap carousel (native momentum, real links, progress dots).
 * ≥768px (reduced-motion / no-WebGL desktop): the same cards as a two-column grid.
 */
function ProjectsStack({ projects, labels, reduceMotion }: ProjectsStackProps) {
  const railRef = useRef<HTMLOListElement>(null);
  const frameRef = useRef(0);
  const [active, setActive] = useState(0);

  const syncRail = useCallback(() => {
    const rail = railRef.current;
    if (!rail || window.matchMedia(DESKTOP_QUERY).matches) return;
    const railRect = rail.getBoundingClientRect();
    const railCenter = railRect.left + railRect.width / 2;
    let nearest = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;
    Array.from(rail.children).forEach((child, index) => {
      const rect = child.getBoundingClientRect();
      const distance = rect.left + rect.width / 2 - railCenter;
      if (!reduceMotion) {
        const normalised = distance / railRect.width;
        const element = child as HTMLElement;
        element.style.setProperty('--p', normalised.toFixed(3));
        element.style.setProperty('--a', Math.min(Math.abs(normalised), COVERFLOW_MAX_DEPTH).toFixed(3));
        // nearer cards paint on top (no preserve-3d inside a scroll container)
        element.style.zIndex = String(COVERFLOW_Z_BASE - Math.round(Math.abs(normalised) * COVERFLOW_Z_STEP));
      }
      if (Math.abs(distance) < nearestDistance) {
        nearestDistance = Math.abs(distance);
        nearest = index;
      }
    });
    setActive(nearest);
  }, [reduceMotion]);

  // subtle tick when a new card snaps into the centre (skips the very first sync)
  const lastActiveRef = useRef<number | null>(null);
  useEffect(() => {
    if (lastActiveRef.current !== null && lastActiveRef.current !== active) haptic(HAPTIC_TAP_MS);
    lastActiveRef.current = active;
  }, [active]);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return undefined;
    const schedule = (): void => {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = requestAnimationFrame(syncRail);
    };
    schedule();
    rail.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frameRef.current);
      rail.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [syncRail]);

  const goTo = useCallback(
    (index: number) => {
      const rail = railRef.current;
      const card = rail?.children[index] as HTMLElement | undefined;
      if (!rail || !card) return;
      rail.scrollTo({
        left: card.offsetLeft - (rail.clientWidth - card.offsetWidth) / 2,
        behavior: reduceMotion ? 'auto' : 'smooth',
      });
    },
    [reduceMotion],
  );

  return (
    <div className="relative overflow-x-clip px-5 py-16 md:px-12 md:py-32">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(50% 30% at 85% 10%, rgba(198,255,61,0.07), transparent 70%),' +
            'radial-gradient(45% 30% at 5% 70%, rgba(45,224,196,0.06), transparent 70%)',
        }}
      />
      <div className="mx-auto max-w-6xl">
        <div className="mb-10 md:mb-16">
          <SectionHeader eyebrow={labels.eyebrow} pre={labels.pre} accent={labels.accent} />
        </div>
        <ol
          ref={railRef}
          className="swipe-rail coverflow-rail -mx-5 -mb-4 -mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-10 pt-4 md:mx-0 md:mb-0 md:mt-0 md:grid md:snap-none md:grid-cols-2 md:gap-8 md:overflow-visible md:px-0 md:pb-0 md:pt-0 md:[scroll-padding-inline:0]"
        >
          {projects.map((project, index) => (
            <StackCard
              key={project.id}
              project={project}
              index={index}
              total={projects.length}
              labels={labels}
              reduceMotion={reduceMotion}
              isActive={index === active}
            />
          ))}
        </ol>

        {/* progress dots: 44px tap targets, phones only */}
        <div className="mt-1 flex items-center justify-center md:hidden" role="group" aria-label={labels.eyebrow}>
          {projects.map((project, index) => (
            <button
              key={project.id}
              type="button"
              onClick={() => goTo(index)}
              aria-label={project.title}
              aria-current={index === active ? 'true' : undefined}
              className={`flex h-11 w-11 items-center justify-center rounded-full ${FOCUS_RING}`}
            >
              <span
                className={`block h-2 rounded-full transition-[width,background-color,box-shadow] duration-300 motion-reduce:transition-none ${
                  index === active
                    ? 'w-7 bg-accent shadow-[0_0_12px_rgba(198,255,61,0.7)]'
                    : 'w-2 bg-white/25'
                }`}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface StackCardProps {
  project: ProjectView;
  index: number;
  total: number;
  labels: GalleryLabels;
  reduceMotion: boolean;
  isActive: boolean;
}

function StackCard({ project, index, total, labels, reduceMotion, isActive }: StackCardProps) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const descriptionId = `project-desc-${project.id}`;
  const isContain = project.imageFit === 'contain';

  const motionProps = useMemo(
    () =>
      reduceMotion
        ? {}
        : {
            variants: cardVariants,
            initial: 'hidden' as const,
            whileInView: 'visible' as const,
            viewport: { once: true, amount: CARD_VIEW_AMOUNT },
          },
    [reduceMotion],
  );

  return (
    <motion.li {...motionProps} className={`relative flex snap-center snap-always md:snap-align-none ${RAIL_CARD_WIDTH} shrink-0 md:w-auto md:max-w-none`}>
      <div
        data-active={isActive}
        className="coverflow-card glass-strong flex w-full flex-col overflow-hidden rounded-3xl transition-[box-shadow,border-color] duration-500 ease-out motion-reduce:transition-none max-md:data-[active=true]:border-accent/30 max-md:data-[active=true]:shadow-[0_24px_70px_-10px_rgba(198,255,61,0.42),0_10px_40px_rgba(0,0,0,0.5)]"
      >
        <div
          className="relative aspect-[4/3] w-full overflow-hidden sm:aspect-[16/10]"
          style={{ background: `linear-gradient(135deg, ${project.tint[0]}, ${project.tint[1]})` }}
        >
          {imageFailed ? (
            <span
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center font-semibold text-[6rem] text-accent/20"
            >
              {project.title.charAt(0)}
            </span>
          ) : (
            <div
              className="absolute inset-0"
              style={
                reduceMotion
                  ? undefined
                  : {
                      transform: `translate3d(calc(var(--p, 0) * -${RAIL_PARALLAX_PERCENT}%), 0, 0) scale(${RAIL_IMAGE_SCALE})`,
                      willChange: 'transform',
                    }
              }
            >
              <Image
                src={project.images[0]}
                alt=""
                fill
                sizes="(min-width: 768px) 45vw, 78vw"
                onError={() => setImageFailed(true)}
                className={isContain ? 'object-contain p-4' : 'object-cover object-top'}
              />
            </div>
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#0a0f16]/80 to-transparent"
          />
          <span
            aria-hidden="true"
            className="glass absolute left-4 top-4 rounded-full px-3 py-1 text-[12px] font-semibold uppercase tracking-[0.24em] text-accent"
          >
            {padIndex(index)} / {padIndex(total - 1)}
          </span>
        </div>

        <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
          <h3 className="serif-accent text-gradient-accent pb-1 text-[2.4rem] leading-[1.02]">{project.title}</h3>
          <div>
            <p id={descriptionId} className="text-[15px] leading-relaxed text-ink/70">
              {expanded ? project.fullDesc : project.shortDesc}
            </p>
            {project.fullDesc !== project.shortDesc && (
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                aria-expanded={expanded}
                aria-controls={descriptionId}
                className={`mt-1 inline-flex min-h-12 items-center gap-1.5 rounded-full text-[14px] font-medium text-accent ${FOCUS_RING}`}
              >
                {expanded ? t('projects.read_less') : t('projects.read_more')}
                <svg
                  aria-hidden="true"
                  className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            )}
          </div>
          <TechChips technologies={project.technologies} label={labels.techLabel} />
          <div className="mt-auto pt-2">
            <ProjectLinks project={project} sourceLabel={labels.source} size="card" />
          </div>
        </div>
      </div>
    </motion.li>
  );
}
