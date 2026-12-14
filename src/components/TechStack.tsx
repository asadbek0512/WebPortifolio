'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll } from 'framer-motion';
import type { Variants } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useDepthVariants } from '@/hooks/useDepthVariants';
import { useCanvasSlot } from '@/hooks/useCanvasSlot';
import { usePerfTier } from '@/hooks/usePerfTier';
import { PHONE_CANVAS_LIMIT, UNLIMITED_CANVASES } from '@/lib/canvasSlots';
import { reportWebGlFailure } from '@/lib/perfTier';
import { haptic, HAPTIC_SELECT_MS, HAPTIC_TAP_MS } from '@/lib/haptics';
import type { SphereFilter } from '@/components/TechSphere';
import {
  TECH_BRANDS,
  TECH_CATEGORIES,
  TECH_SPHERE_ENTRIES,
  TECH_STACK,
  getMonogram,
  getTechIconSrc,
} from '@/data/techStack';
import type { TechCategory } from '@/data/techStack';

const TechScene = dynamic(() => import('@/components/TechScene'), { ssr: false });
const TechSphere = dynamic(() => import('@/components/TechSphere'), { ssr: false });

const DESKTOP_QUERY = '(min-width: 768px)';
const NEAR_VIEWPORT_MARGIN = '240px 0px 240px 0px';
const SCROLL_OFFSET: ['start end', 'center center'] = ['start end', 'center center'];
const CANVAS_FADE_S = 1.2;
const ICON_SIZE_PX = 20;
const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const REVEAL_DURATION_S = 0.9;
const CARD_STAGGER_S = 0.12;
const CHIP_STAGGER_S = 0.025;
const LINE_EXTRA_S = 0.2;
const CHIP_DURATION_S = 0.5;
const CHIP_RISE_PX = 12;
const CARD_RISE_PX = 36;
const STAGE_RISE_PX = 40;
const CATEGORY_INDEX_PAD = 2;

const lineVariants: Variants = {
  hidden: { y: '110%' },
  visible: { y: '0%', transition: { duration: REVEAL_DURATION_S + LINE_EXTRA_S, ease: EASE_OUT_EXPO } },
};

const cardVariants: Variants = {
  hidden: { opacity: 0, y: CARD_RISE_PX },
  visible: (index: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: REVEAL_DURATION_S, ease: EASE_OUT_EXPO, delay: index * CARD_STAGGER_S },
  }),
};

type StageMode = 'pending' | 'scene' | 'sphere' | 'grid';

const FILTER_ORDER: readonly SphereFilter[] = ['all', ...TECH_CATEGORIES];

export default function TechStack() {
  const { t } = useLanguage();
  const headerVariants = useDepthVariants();
  const stageRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [webGlFailed, setWebGlFailed] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneRequested, setSceneRequested] = useState(false);
  const [filter, setFilter] = useState<SphereFilter>('all');
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const tier = usePerfTier();
  const isFull = tier === 'full';
  // lite: the sphere is opt-in (button) and lives only while the stage is on screen
  const [sphereOptedIn, setSphereOptedIn] = useState(false);

  const nearViewport = useInView(stageRef, { margin: NEAR_VIEWPORT_MARGIN });
  const { scrollYProgress } = useScroll({ target: stageRef, offset: SCROLL_OFFSET });

  // lazy-mount: the canvas is created the first time the stage gets close to the viewport
  useEffect(() => {
    if (nearViewport) setSceneRequested(true);
  }, [nearViewport]);

  const handleUnavailable = useCallback(() => {
    setWebGlFailed(true);
    reportWebGlFailure();
  }, []);
  const handleReady = useCallback(() => setSceneReady(true), []);
  const getScrollProgress = useCallback(() => scrollYProgress.get(), [scrollYProgress]);

  let mode: StageMode = 'pending';
  if (isDesktop !== null && prefersReducedMotion !== null) {
    if (prefersReducedMotion || webGlFailed || tier === 'minimal') mode = 'grid';
    else if (isFull) mode = isDesktop ? 'scene' : 'sphere';
    else mode = 'sphere';
  }

  const handleFilter = useCallback((next: SphereFilter) => {
    haptic(HAPTIC_TAP_MS);
    setFilter(next);
    setSelectedName((current) => {
      if (!current || next === 'all') return current;
      const entry = TECH_SPHERE_ENTRIES.find((candidate) => candidate.name === current);
      return entry?.categories.includes(next) ? current : null;
    });
  }, []);
  const handleSelect = useCallback((name: string | null) => setSelectedName(name), []);

  const categoryLabels: Record<TechCategory, string> = {
    frontend: t('techstack.frontend'),
    backend: t('techstack.backend'),
    devops: t('techstack.devops'),
  };

  return (
    <section id="stack" className="relative overflow-x-clip px-5 py-16 font-sans md:px-12 md:py-36">
      <div
        aria-hidden="true"
        className="section-glow pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(50% 40% at 80% 20%, rgba(198,255,61,0.07), transparent 70%),' +
            'radial-gradient(45% 40% at 10% 80%, rgba(45,224,196,0.06), transparent 70%)',
        }}
      />

      <div className="mx-auto max-w-6xl">
        <motion.div
          className="mb-12 md:mb-16"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-80px' }}
          transition={{ staggerChildren: CARD_STAGGER_S }}
        >
          <motion.p
            variants={headerVariants}
            className="glass mb-6 inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-[12px] font-medium uppercase tracking-[0.28em] text-ink/75"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(198,255,61,0.9)]" />
            {t('techstack.eyebrow')}
          </motion.p>

          <h2 className="text-[clamp(2.2rem,6vw,4.6rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink">
            <span className="block overflow-hidden pb-[0.1em]">
              <motion.span className="block" variants={lineVariants}>
                {t('techstack.headline_pre')}
              </motion.span>
            </span>
            <span className="block overflow-hidden pb-[0.14em]">
              <motion.span className="serif-accent block text-gradient-accent" variants={lineVariants}>
                {t('techstack.headline_accent')}
              </motion.span>
            </span>
          </h2>
        </motion.div>

        <div ref={stageRef}>
          {mode === 'pending' && <div aria-hidden="true" className="min-h-[24rem]" />}

          {mode === 'scene' && (
            <motion.div
              initial={{ opacity: 0, y: STAGE_RISE_PX }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: REVEAL_DURATION_S, ease: EASE_OUT_EXPO }}
              className="glass-strong relative h-[460px] overflow-hidden rounded-[2rem] lg:h-[580px]"
            >
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(55% 55% at 50% 55%, rgba(198,255,61,0.10), transparent 72%),' +
                    'radial-gradient(60% 40% at 50% 110%, rgba(45,224,196,0.10), transparent 70%)',
                }}
              />
              {sceneRequested && (
                <motion.div
                  className="absolute inset-0"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: sceneReady ? 1 : 0 }}
                  transition={{ duration: CANVAS_FADE_S, ease: 'easeOut' }}
                >
                  <TechScene
                    active={nearViewport}
                    getScrollProgress={getScrollProgress}
                    categoryLabels={categoryLabels}
                    onUnavailable={handleUnavailable}
                    onReady={handleReady}
                  />
                </motion.div>
              )}
              <p className="pointer-events-none absolute bottom-5 left-6 flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] text-ink/45">
                <span className="h-1 w-6 rounded-full bg-accent/70" />
                {t('techstack.hint')}
              </p>
              {/* the canvas is decorative; screen readers get the real list */}
              <ul className="sr-only">
                {TECH_CATEGORIES.flatMap((category) =>
                  TECH_STACK[category].map((name) => (
                    <li key={`${category}:${name}`}>{`${categoryLabels[category]}: ${name}`}</li>
                  )),
                )}
              </ul>
            </motion.div>
          )}

          {mode === 'sphere' && (
            <SphereStage
              categoryLabels={categoryLabels}
              filter={filter}
              onFilter={handleFilter}
              selectedName={selectedName}
              onSelect={handleSelect}
              sceneRequested={isFull ? sceneRequested : sphereOptedIn}
              nearViewport={nearViewport}
              lowEnd={!isFull}
              needsOptIn={!isFull}
              onOptIn={() => setSphereOptedIn(true)}
              onUnavailable={handleUnavailable}
            />
          )}

          {mode === 'grid' && <TechGrid categoryLabels={categoryLabels} />}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── phone: interactive 3D icon sphere ───────────────────────── */

interface SphereStageProps {
  categoryLabels: Record<TechCategory, string>;
  filter: SphereFilter;
  onFilter: (filter: SphereFilter) => void;
  selectedName: string | null;
  onSelect: (name: string | null) => void;
  sceneRequested: boolean;
  nearViewport: boolean;
  lowEnd: boolean;
  /** Lite tier: show the plain tile grid until the visitor taps "Interactive 3D". */
  needsOptIn: boolean;
  onOptIn: () => void;
  onUnavailable: () => void;
}

function SphereStage({
  categoryLabels,
  filter,
  onFilter,
  selectedName,
  onSelect,
  sceneRequested,
  nearViewport,
  lowEnd,
  needsOptIn,
  onOptIn,
  onUnavailable,
}: SphereStageProps) {
  const { t } = useLanguage();
  // lite: one canvas at most, only while near the viewport; full keeps its original behaviour
  const mountSphere = useCanvasSlot(
    'sphere',
    sceneRequested && (needsOptIn ? nearViewport : true),
    needsOptIn ? PHONE_CANVAS_LIMIT : UNLIMITED_CANVASES,
  );
  const [ready, setReady] = useState(false);
  const handleReady = useCallback(() => setReady(true), []);
  const selected = TECH_SPHERE_ENTRIES.find((entry) => entry.name === selectedName) ?? null;

  // lite, before the visitor opts in: the plain tile grid, with the opt-in button ABOVE it so the swap to the
  // sphere stage never moves what is under the finger. After opting in the stage keeps its height and only the
  // canvas comes and goes (it is unmounted off-screen), so there is no layout jump either way.
  if (needsOptIn && !sceneRequested) {
    return (
      <div>
        <div className="mb-6 flex justify-center">
          <button
            type="button"
            onClick={() => {
              haptic(HAPTIC_SELECT_MS);
              onOptIn();
            }}
            className="press glass inline-flex min-h-12 items-center gap-2.5 rounded-full px-6 text-[13px] font-semibold uppercase tracking-[0.16em] text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(198,255,61,0.9)]" />
            {t('techstack.interactive_3d')}
          </button>
        </div>
        <TechGrid categoryLabels={categoryLabels} />
      </div>
    );
  }

  const filterLabel = (value: SphereFilter): string =>
    value === 'all' ? t('techstack.filter_all') : categoryLabels[value];
  const filterCount = (value: SphereFilter): number =>
    value === 'all'
      ? TECH_SPHERE_ENTRIES.length
      : TECH_SPHERE_ENTRIES.filter((entry) => entry.categories.includes(value)).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: STAGE_RISE_PX }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: REVEAL_DURATION_S, ease: EASE_OUT_EXPO }}
    >
      <div role="group" aria-label={t('techstack.filter_label')} className="mb-4 flex flex-wrap justify-center gap-2">
        {FILTER_ORDER.map((value) => {
          const isOn = filter === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={isOn}
              onClick={() => onFilter(value)}
              className={`press inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[13px] font-medium transition-[background-color,border-color,color,box-shadow] duration-300 ${
                isOn
                  ? 'border-accent bg-accent text-bg shadow-[0_0_24px_-4px_rgba(198,255,61,0.7)]'
                  : 'border-white/12 bg-white/[0.04] text-ink/80'
              }`}
            >
              {filterLabel(value)}
              <span className={`text-[11px] tabular-nums ${isOn ? 'text-bg/70' : 'text-ink/45'}`}>{filterCount(value)}</span>
            </button>
          );
        })}
      </div>

      <div className="conic-border rounded-[2rem]" style={{ '--conic-fill': '#080b11' } as CSSProperties}>
        <div className="sphere-stage relative h-[clamp(21rem,112vw,30rem)] overflow-hidden rounded-[2rem]">
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(55% 50% at 50% 46%, rgba(198,255,61,0.13), transparent 72%),' +
                'radial-gradient(60% 40% at 50% 110%, rgba(45,224,196,0.14), transparent 70%)',
            }}
          />
          {mountSphere && (
            <motion.div
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: ready ? 1 : 0 }}
              transition={{ duration: CANVAS_FADE_S, ease: 'easeOut' }}
            >
              <TechSphere
                active={nearViewport}
                filter={filter}
                selectedName={selectedName}
                onSelect={onSelect}
                onUnavailable={onUnavailable}
                onReady={handleReady}
                lowEnd={lowEnd}
              />
            </motion.div>
          )}

          <div className="pointer-events-none absolute inset-x-3 bottom-3 min-h-[3.75rem]">
            <AnimatePresence mode="wait" initial={false}>
              {selected ? (
                <motion.div
                  key={selected.name}
                  initial={{ opacity: 0, y: 14, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
                  style={{ '--brand': selected.brandColor } as CSSProperties}
                  className="glass-strong pointer-events-auto flex items-center gap-3 rounded-2xl border-[var(--brand)] p-2.5 pr-1.5 shadow-[0_0_30px_-8px_var(--brand)]"
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                      selected.plate === 'light' ? 'bg-white' : 'bg-white/[0.07]'
                    }`}
                  >
                    <Image src={selected.icon} alt="" width={ICON_SIZE_PX} height={ICON_SIZE_PX} unoptimized className="h-6 w-6 object-contain" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold leading-tight text-ink">{selected.name}</span>
                    <span className="block truncate text-[11px] uppercase tracking-[0.18em] text-ink/55">
                      {selected.categories.map((category) => categoryLabels[category]).join(' · ')}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      haptic(HAPTIC_SELECT_MS);
                      onSelect(null);
                    }}
                    aria-label={t('techstack.clear')}
                    className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink/60"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </motion.div>
              ) : (
                <motion.p
                  key="hint"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex min-h-[3.75rem] items-end justify-center gap-2 pb-1 text-[11px] uppercase tracking-[0.2em] text-ink/50"
                >
                  <span className="mb-1.5 h-1 w-5 rounded-full bg-accent/70" />
                  {t('techstack.sphere_hint')}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* the canvas is decorative; screen readers get the real list + the current selection */}
      <p className="sr-only" aria-live="polite">
        {selected ? selected.name : ''}
      </p>
      <ul className="sr-only">
        {TECH_CATEGORIES.flatMap((category) =>
          TECH_STACK[category].map((name) => (
            <li key={`${category}:${name}`}>{`${categoryLabels[category]}: ${name}`}</li>
          )),
        )}
      </ul>
    </motion.div>
  );
}

/* ───────────────────────── glass grid fallback ───────────────────────── */

function TechGrid({ categoryLabels }: { categoryLabels: Record<TechCategory, string> }) {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {TECH_CATEGORIES.map((category, cardIndex) => (
        <motion.div
          key={category}
          custom={cardIndex}
          variants={cardVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          className="glass-strong relative overflow-hidden rounded-3xl p-4 sm:p-6"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-accent/15 blur-3xl md:hidden"
          />
          <div className="relative mb-4 flex items-center justify-between gap-3 border-b border-white/10 pb-4 md:mb-5">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-accent/40 bg-accent/10 font-body text-[12px] text-accent md:hidden"
              >
                {String(cardIndex + 1).padStart(CATEGORY_INDEX_PAD, '0')}
              </span>
              <h3 className="text-[14px] font-semibold uppercase tracking-[0.22em] text-ink md:text-[12px] md:tracking-[0.26em] md:text-ink/80">
                {categoryLabels[category]}
              </h3>
            </div>
            <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-[13px] font-semibold text-accent md:bg-transparent md:px-0 md:py-0 md:text-[12px] md:font-medium">
              {TECH_STACK[category].length}
            </span>
          </div>
          <motion.ul
            className="grid grid-cols-3 gap-2 md:flex md:flex-wrap"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '-60px' }}
            transition={{ staggerChildren: CHIP_STAGGER_S }}
          >
            {TECH_STACK[category].map((name) => (
              <TechChip key={name} name={name} />
            ))}
          </motion.ul>
        </motion.div>
      ))}
    </div>
  );
}

const chipVariants: Variants = {
  hidden: { opacity: 0, y: CHIP_RISE_PX },
  visible: { opacity: 1, y: 0, transition: { duration: CHIP_DURATION_S, ease: EASE_OUT_EXPO } },
};

function TechChip({ name }: { name: string }) {
  const [iconFailed, setIconFailed] = useState(false);
  const brand = TECH_BRANDS[name];
  const onLight = brand.plate === 'light';
  const chipStyle = { '--brand': brand.brandColor } as CSSProperties;
  return (
    <motion.li
      variants={chipVariants}
      style={chipStyle}
      className="glass press group flex min-h-[5.25rem] flex-col items-center justify-center gap-2 rounded-2xl px-1.5 py-3 break-words text-center text-[13px] font-medium leading-tight text-ink/85 transition-[border-color,box-shadow,color,transform] duration-300 hover:border-[var(--brand)] hover:text-ink hover:shadow-[0_0_22px_-6px_var(--brand)] active:border-[var(--brand)] md:inline-flex md:min-h-0 md:flex-row md:justify-start md:gap-2.5 md:rounded-full md:py-1.5 md:pl-2 md:pr-3.5 md:text-left"
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tracking-tight text-accent transition-transform duration-300 group-hover:scale-110 md:h-8 md:w-8 md:text-[10px] ${
          onLight && !iconFailed ? 'bg-white' : 'bg-white/[0.06]'
        }`}
      >
        {iconFailed ? (
          getMonogram(name)
        ) : (
          <Image
            src={getTechIconSrc(name)}
            width={ICON_SIZE_PX}
            height={ICON_SIZE_PX}
            alt=""
            unoptimized
            loading="lazy"
            onError={() => setIconFailed(true)}
            className="h-6 w-6 object-contain md:h-5 md:w-5"
          />
        )}
      </span>
      {name}
    </motion.li>
  );
}
