'use client';

import type { CSSProperties } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import type { TechCategory, TechSphereEntry } from '@/data/techStack';
import type { OrbitPanelSide } from '@/lib/techOrbitConfig';

const ICON_PX = 32;
const PANEL_ENTER_Y_PX = 14;
const PANEL_EXIT_Y_PX = 8;
const PANEL_ENTER_S = 0.34;
const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface OrbitInfoPanelProps {
  entry: TechSphereEntry;
  categoryLabels: Record<TechCategory, string>;
  /** Real project titles whose technology list names this entry; empty hides the line. */
  projectTitles: readonly string[];
  side: OrbitPanelSide;
  pinned: boolean;
  usedInLabel: string;
  releaseLabel: string;
  clearLabel: string;
  onClear: () => void;
}

export default function OrbitInfoPanel({
  entry,
  categoryLabels,
  projectTitles,
  side,
  pinned,
  usedInLabel,
  releaseLabel,
  clearLabel,
  onClear,
}: OrbitInfoPanelProps) {
  const sideClass = side === 'left' ? 'left-4 xl:left-24' : 'right-4';
  return (
    <motion.div
      initial={{ opacity: 0, y: PANEL_ENTER_Y_PX, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: PANEL_EXIT_Y_PX, scale: 0.98 }}
      transition={{ duration: PANEL_ENTER_S, ease: EASE_OUT_EXPO }}
      style={{ '--brand': entry.brandColor } as CSSProperties}
      className={`glass-strong absolute bottom-4 z-10 w-[min(21rem,calc(100%-2rem))] rounded-3xl border-[var(--brand)] p-4 shadow-[0_0_44px_-12px_var(--brand)] ${sideClass} ${
        pinned ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      <div className="flex items-center gap-3.5">
        <span
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${
            entry.plate === 'light' ? 'bg-white' : 'bg-white/[0.07]'
          }`}
        >
          <Image src={entry.icon} alt="" width={ICON_PX} height={ICON_PX} unoptimized className="h-8 w-8 object-contain" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[22px] font-semibold leading-tight tracking-[-0.02em] text-ink">{entry.name}</span>
          <span className="block truncate text-[11px] uppercase tracking-[0.2em] text-ink/55">
            {entry.categories.map((category) => categoryLabels[category]).join(' · ')}
          </span>
        </span>
        {pinned && (
          <button
            type="button"
            onClick={onClear}
            aria-label={clearLabel}
            className="press -mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink/60 transition-colors hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {projectTitles.length > 0 && (
        <div className="mt-3.5 border-t border-white/10 pt-3">
          <p className="mb-2 text-[11px] uppercase tracking-[0.2em] text-ink/45">{usedInLabel}</p>
          <ul className="flex flex-wrap gap-1.5">
            {projectTitles.map((title) => (
              <li key={title} className="rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[12px] font-medium text-ink/85">
                {title}
              </li>
            ))}
          </ul>
        </div>
      )}

      {pinned && <p className="mt-3 text-[11px] text-ink/40">{releaseLabel}</p>}
    </motion.div>
  );
}
