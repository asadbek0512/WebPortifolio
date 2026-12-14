'use client';

import type { Variants } from 'framer-motion';
import { motion } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import type { ProjectView } from '@/lib/projectsShowcase';

export const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const REVEAL_DURATION_S = 0.9;
export const STAGGER_S = 0.12;
export const PANEL_IN_S = 0.7;
export const PANEL_IN_DELAY_S = 0.12;
export const PANEL_OUT_S = 0.3;
export const PANEL_RISE_PX = 28;
export const CARD_RISE_PX = 36;
export const LINE_EXTRA_S = 0.2;
export const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export const padIndex = (index: number): string => String(index + 1).padStart(2, '0');

/* ───────────────────────── shared bits ───────────────────────── */

export const headerVariants: Variants = {
  hidden: { opacity: 0, y: 28, filter: 'blur(8px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: REVEAL_DURATION_S, ease: EASE_OUT_EXPO },
  },
};

export const lineVariants: Variants = {
  hidden: { y: '110%' },
  visible: { y: '0%', transition: { duration: REVEAL_DURATION_S + LINE_EXTRA_S, ease: EASE_OUT_EXPO } },
};

export const cardVariants: Variants = {
  hidden: { opacity: 0, y: CARD_RISE_PX },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: REVEAL_DURATION_S, ease: EASE_OUT_EXPO },
  },
};

export const panelVariants: Variants = {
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

export function ArrowIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 17L17 7M9 7h8v8" />
    </svg>
  );
}

export interface SectionHeaderProps {
  eyebrow: string;
  pre: string;
  accent: string;
  compact?: boolean;
}

export function SectionHeader({ eyebrow, pre, accent, compact = false }: SectionHeaderProps) {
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

export interface TechChipsProps {
  technologies: readonly string[];
  label: string;
}

export function TechChips({ technologies, label }: TechChipsProps) {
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

export interface ProjectLinksProps {
  project: ProjectView;
  sourceLabel: string;
  onFocus?: () => void;
  size: 'panel' | 'card';
}

export function ProjectLinks({ project, sourceLabel, onFocus, size }: ProjectLinksProps) {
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

export interface GalleryLabels {
  eyebrow: string;
  pre: string;
  accent: string;
  source: string;
  techLabel: string;
}
