'use client';

import { useCallback, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { usePerfTier } from '@/hooks/usePerfTier';
import { reportWebGlFailure } from '@/lib/perfTier';
import { PROJECT_BLUR } from '@/data/projectBlur';
import { PROJECTS } from '@/data/projects';
import type { ProjectView } from '@/lib/projectsShowcase';
import {
  ArrowIcon,
  FOCUS_RING,
  ProjectLinks,
  SectionHeader,
  TechChips,
  cardVariants,
  padIndex,
} from '@/components/ProjectsParts';
import type { GalleryLabels } from '@/components/ProjectsParts';

/** Desktop pinned 3D gallery (gsap + ScrollTrigger + WebGL): its own chunk, only fetched on `full` desktop. */
const PinnedGallery = dynamic(() => import('@/components/ProjectsPinned'), { ssr: false });
/** Phone showcase: client-only and kept out of the first-load bundle. */
const MobileProjects = dynamic(() => import('@/components/MobileProjects'), { ssr: false });

const DESKTOP_QUERY = '(min-width: 768px)';

type GalleryMode = 'pending' | 'phone' | 'pinned' | 'stack';

/* ───────────────────────── root ───────────────────────── */

export default function Projects() {
  const { t } = useLanguage();
  const prefersReducedMotion = useReducedMotion();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const tier = usePerfTier();
  const [webGlFailed, setWebGlFailed] = useState(false);

  let mode: GalleryMode = 'pending';
  if (isDesktop !== null && prefersReducedMotion !== null) {
    if (!isDesktop) mode = 'phone';
    else mode = !prefersReducedMotion && !webGlFailed && tier === 'full' ? 'pinned' : 'stack';
  }

  const projects: ProjectView[] = PROJECTS.map((project) => ({
    ...project,
    shortDesc: t(`projects.${project.id}.shortDesc`),
    fullDesc: t(`projects.${project.id}.fullDesc`),
    liveLabel: t(project.liveLabelKey),
    category: t(`projects.category.${project.id}`),
  }));

  const handleUnavailable = useCallback(() => {
    setWebGlFailed(true);
    reportWebGlFailure();
  }, []);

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
      {mode === 'phone' && <MobileProjects projects={projects} reduceMotion={Boolean(prefersReducedMotion) || tier === 'minimal'} />}
      {mode === 'pinned' && (
        <PinnedGallery projects={projects} labels={labels} onUnavailable={handleUnavailable} />
      )}
      {mode === 'stack' && (
        <ProjectsStack projects={projects} labels={labels} reduceMotion={Boolean(prefersReducedMotion)} />
      )}
    </section>
  );
}


/* ───────────────────────── stack fallback (desktop: reduced motion / no WebGL) ───────────────────────── */

const STACK_IMAGE_SCALE = 1.16;
const CARD_VIEW_AMOUNT = 0.05;

interface ProjectsStackProps {
  projects: readonly ProjectView[];
  labels: GalleryLabels;
  reduceMotion: boolean;
}

/** ≥768px without the pinned WebGL gallery: the cards as a two-column grid (phones use `MobileProjects`). */
function ProjectsStack({ projects, labels, reduceMotion }: ProjectsStackProps) {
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
        <ol className="grid grid-cols-1 gap-8 md:grid-cols-2">
          {projects.map((project, index) => (
            <StackCard
              key={project.id}
              project={project}
              index={index}
              total={projects.length}
              labels={labels}
              reduceMotion={reduceMotion}
            />
          ))}
        </ol>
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
}

function StackCard({ project, index, total, labels, reduceMotion }: StackCardProps) {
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
    <motion.li {...motionProps} className="relative flex">
      <div className="glass-strong flex w-full flex-col overflow-hidden rounded-3xl">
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
              style={reduceMotion ? undefined : { transform: `scale(${STACK_IMAGE_SCALE})`, willChange: 'transform' }}
            >
              <Image
                src={project.images[0]}
                alt=""
                fill
                sizes="(min-width: 768px) 45vw, 78vw"
                placeholder={PROJECT_BLUR[project.images[0]] ? 'blur' : 'empty'}
                blurDataURL={PROJECT_BLUR[project.images[0]]}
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
