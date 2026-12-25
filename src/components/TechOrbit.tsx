'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion, useInView } from 'framer-motion';
import OrbitInfoPanel from '@/components/techOrbit/OrbitInfoPanel';
import type { SphereFilter } from '@/components/TechSphere';
import { useLanguage } from '@/contexts/LanguageContext';
import { TECH_CATEGORIES, TECH_SPHERE_ENTRIES, TECH_STACK } from '@/data/techStack';
import type { TechCategory } from '@/data/techStack';
import type { HoverInfo, OrbitPanelSide } from '@/lib/techOrbitConfig';
import { TILES, TILE_INDEX_BY_KEY } from '@/lib/techOrbitLayout';
import { getProjectTitlesUsing } from '@/lib/techOrbitProjects';

const OrbitCanvas = dynamic(() => import('@/components/techOrbit/OrbitCanvas'), { ssr: false });

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const STAGE_RISE_PX = 40;
const REVEAL_DURATION_S = 0.9;
const CANVAS_FADE_S = 1.2;
const REVEAL_VIEW_AMOUNT = 0.35;
const FILTER_ORDER: readonly SphereFilter[] = ['all', ...TECH_CATEGORIES];
const DEFAULT_PANEL_SIDE: OrbitPanelSide = 'right';
/** Fades the canvas into the page on every side so the stage has no visible box. */
const EDGE_FADE_MASK =
  'linear-gradient(to right, transparent 0, #000 7%, #000 93%, transparent 100%),' +
  'linear-gradient(to bottom, transparent 0, #000 13%, #000 87%, transparent 100%)';

const EDGE_FADE_STYLE = {
  maskImage: EDGE_FADE_MASK,
  WebkitMaskImage: EDGE_FADE_MASK,
  maskComposite: 'intersect',
  WebkitMaskComposite: 'source-in',
} as CSSProperties;

interface PinnedTile {
  key: string;
  side: OrbitPanelSide;
}

interface TechOrbitProps {
  /** Render loop runs only while true (stage near the viewport). */
  active: boolean;
  /** The canvas is created lazily, the first time the stage gets close to the viewport. */
  sceneRequested: boolean;
  categoryLabels: Record<TechCategory, string>;
  onUnavailable: () => void;
}

function tileName(key: string): string | null {
  const index = TILE_INDEX_BY_KEY.get(key);
  return index === undefined ? null : TILES[index].entry.name;
}

function filterCount(value: SphereFilter): number {
  return value === 'all'
    ? TECH_SPHERE_ENTRIES.length
    : TECH_SPHERE_ENTRIES.filter((entry) => entry.categories.includes(value)).length;
}

export default function TechOrbit({ active, sceneRequested, categoryLabels, onUnavailable }: TechOrbitProps) {
  const { t } = useLanguage();
  const stageRef = useRef<HTMLDivElement>(null);
  const lastSideRef = useRef<OrbitPanelSide>(DEFAULT_PANEL_SIDE);
  const revealed = useInView(stageRef, { once: true, amount: REVEAL_VIEW_AMOUNT });
  const [ready, setReady] = useState(false);
  const [filter, setFilter] = useState<SphereFilter>('all');
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [pinned, setPinned] = useState<PinnedTile | null>(null);

  const handleReady = useCallback(() => setReady(true), []);
  const handleHover = useCallback((info: HoverInfo | null) => {
    if (info) lastSideRef.current = info.side;
    setHover(info);
  }, []);
  const handlePick = useCallback((key: string | null) => {
    setPinned((current) => (key === null || current?.key === key ? null : { key, side: lastSideRef.current }));
  }, []);
  const handleClear = useCallback(() => setPinned(null), []);
  const handleFilter = useCallback((next: SphereFilter) => {
    setFilter(next);
    setPinned((current) => (current && (next === 'all' || current.key.startsWith(`${next}:`)) ? current : null));
  }, []);

  useEffect(() => {
    if (!pinned) return undefined;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setPinned(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pinned]);

  const shownKey = hover?.key ?? pinned?.key ?? null;
  const shownName = shownKey === null ? null : tileName(shownKey);
  const shownEntry = shownName === null ? null : (TECH_SPHERE_ENTRIES.find((entry) => entry.name === shownName) ?? null);
  const shownSide = hover?.side ?? pinned?.side ?? DEFAULT_PANEL_SIDE;
  const isPinnedShown = hover === null && pinned !== null;

  const filterLabel = (value: SphereFilter): string =>
    value === 'all' ? t('techstack.filter_all') : categoryLabels[value];

  return (
    <div className="relative left-1/2 w-[min(1400px,calc(100vw-2rem))] -translate-x-1/2">
      <motion.div
        initial={{ opacity: 0, y: STAGE_RISE_PX }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: REVEAL_DURATION_S, ease: EASE_OUT_EXPO }}
      >
        <div
          ref={stageRef}
          role="group"
          aria-label={t('techstack.orbit_label')}
          className="relative h-[clamp(440px,56vh,580px)] lg:h-[clamp(560px,78vh,820px)]"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(48% 52% at 50% 50%, rgba(198,255,61,0.07), transparent 72%),' +
                'radial-gradient(40% 30% at 50% 100%, rgba(45,224,196,0.07), transparent 70%)',
              ...EDGE_FADE_STYLE,
            }}
          />
          {sceneRequested && (
            <motion.div
              aria-hidden="true"
              className="absolute inset-0"
              style={EDGE_FADE_STYLE}
              initial={{ opacity: 0 }}
              animate={{ opacity: ready ? 1 : 0 }}
              transition={{ duration: CANVAS_FADE_S, ease: 'easeOut' }}
            >
              <OrbitCanvas
                active={active}
                revealed={revealed}
                filter={filter}
                pinnedKey={pinned?.key ?? null}
                onHover={handleHover}
                onPick={handlePick}
                onUnavailable={onUnavailable}
                onReady={handleReady}
              />
            </motion.div>
          )}

          <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-3">
            <div role="group" aria-label={t('techstack.filter_label')} className="flex flex-wrap justify-center gap-2">
              {FILTER_ORDER.map((value) => {
                const isOn = filter === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() => handleFilter(value)}
                    className={`press pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[13px] font-medium backdrop-blur-md transition-[background-color,border-color,color,box-shadow] duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      isOn
                        ? 'border-accent bg-accent text-bg shadow-[0_0_24px_-4px_rgba(198,255,61,0.7)]'
                        : 'border-white/12 bg-white/[0.04] text-ink/80 hover:border-white/30 hover:text-ink'
                    }`}
                  >
                    {filterLabel(value)}
                    <span className={`text-[11px] tabular-nums ${isOn ? 'text-bg/70' : 'text-ink/45'}`}>{filterCount(value)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {shownEntry && (
              <OrbitInfoPanel
                key={shownEntry.name}
                entry={shownEntry}
                categoryLabels={categoryLabels}
                projectTitles={getProjectTitlesUsing(shownEntry.name)}
                side={shownSide}
                pinned={isPinnedShown}
                usedInLabel={t('techstack.orbit_used_in')}
                releaseLabel={t('techstack.orbit_release')}
                clearLabel={t('techstack.clear')}
                onClear={handleClear}
              />
            )}
          </AnimatePresence>

          <p
            className={`pointer-events-none absolute inset-x-0 bottom-3 flex items-center justify-center gap-2 text-[11px] uppercase tracking-[0.24em] text-ink/45 transition-opacity duration-300 ${
              shownEntry ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <span className="h-1 w-6 rounded-full bg-accent/70" />
            {t('techstack.hint')}
          </p>

          {/* the canvas is decorative; screen readers get the real list + the current selection */}
          <p className="sr-only" aria-live="polite">
            {shownEntry ? shownEntry.name : ''}
          </p>
          <ul className="sr-only">
            {TECH_CATEGORIES.flatMap((category) =>
              TECH_STACK[category].map((name) => (
                <li key={`${category}:${name}`}>{`${categoryLabels[category]}: ${name}`}</li>
              )),
            )}
          </ul>
        </div>
      </motion.div>
    </div>
  );
}
