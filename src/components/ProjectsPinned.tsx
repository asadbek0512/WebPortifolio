'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { motion, useInView } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { useLanguage } from '@/contexts/LanguageContext';
import { PROJECTS } from '@/data/projects';
import { activeProjectIndex, progressForProject } from '@/lib/projectsTimeline';
import type { ProjectView } from '@/lib/projectsShowcase';
import type { SceneProject } from '@/components/ProjectsScene';
import {
  ArrowIcon,
  FOCUS_RING,
  ProjectLinks,
  SectionHeader,
  TechChips,
  padIndex,
  panelVariants,
} from '@/components/ProjectsParts';
import type { GalleryLabels } from '@/components/ProjectsParts';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

const ProjectsScene = dynamic(() => import('@/components/ProjectsScene'), { ssr: false });

const NEAR_VIEWPORT_MARGIN = '240px 0px 240px 0px';
const CANVAS_FADE_S = 1.2;
/** Scroll length of the pinned section, in viewport heights per project-to-project gap. */
const PIN_VH_PER_GAP = 1;
const HINT_HIDE_PROGRESS = 0.02;
const JUMP_DURATION_S = 1.1;

const SCENE_PROJECTS: readonly SceneProject[] = PROJECTS.map((project) => ({
  id: project.id,
  title: project.title,
  image: project.images[0],
  fit: project.imageFit,
  tint: project.tint,
}));

interface PinnedGalleryProps {
  projects: readonly ProjectView[];
  labels: GalleryLabels;
  onUnavailable: () => void;
}

export default function PinnedGallery({ projects, labels, onUnavailable }: PinnedGalleryProps) {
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
