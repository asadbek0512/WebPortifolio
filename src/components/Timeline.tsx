'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import type { MotionValue } from 'framer-motion';
import { useIsPhone } from '@/hooks/useIsPhone';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
/** Viewport height ratio the line tip tracks while scrolling. */
const TIP_VIEWPORT_RATIO = 0.62;
const LINE_SPRING = { stiffness: 140, damping: 30, mass: 0.35 };
const REVEAL_OFFSET_PX = 36;
const REVEAL_DURATION_S = 0.9;
const REVEAL_MARGIN = '-70px';
const HALF = 0.5;
const FULL = 1;
const HEAD_FADE_EDGE = 0.015;
const PERCENT = 100;
const PHONE_FLIP_DEG = -22;
const PHONE_PERSPECTIVE_PX = 900;
const PHONE_BLUR_PX = 10;

interface TimelineContextValue {
  progress: MotionValue<number>;
  containerRef: RefObject<HTMLDivElement>;
  reduced: boolean;
}

const TimelineContext = createContext<TimelineContextValue | null>(null);

function useTimeline(): TimelineContextValue {
  const value = useContext(TimelineContext);
  if (!value) throw new Error('Timeline parts must be rendered inside <Timeline>');
  return value;
}

interface TimelineProps {
  children: ReactNode;
  className?: string;
}

/**
 * Vertical rail whose lime fill is drawn by scroll. With reduced motion the
 * rail is fully drawn and every node is lit.
 */
export default function Timeline({ children, className = '' }: TimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: [`start ${TIP_VIEWPORT_RATIO}`, `end ${TIP_VIEWPORT_RATIO}`],
  });
  const smooth = useSpring(scrollYProgress, LINE_SPRING);
  const progress = reduced ? scrollYProgress : smooth;

  const headTop = useTransform(progress, (v) => `${Math.min(Math.max(v, 0), FULL) * PERCENT}%`);
  const headOpacity = useTransform(
    progress,
    [0, HEAD_FADE_EDGE, FULL - HEAD_FADE_EDGE, FULL],
    [0, FULL, FULL, 0],
  );

  return (
    <TimelineContext.Provider value={{ progress, containerRef, reduced }}>
      <div ref={containerRef} className={`relative ${className}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-[11px] top-0 w-px -translate-x-1/2 bg-white/10"
        >
          <motion.div
            className="h-full w-full origin-top bg-gradient-to-b from-accent via-accent to-accent-teal shadow-[0_0_14px_rgba(198,255,61,0.7)]"
            style={{ scaleY: reduced ? FULL : progress }}
          />
          {!reduced && (
            <motion.span
              className="absolute left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_18px_4px_rgba(198,255,61,0.75)]"
              style={{ top: headTop, opacity: headOpacity }}
            />
          )}
        </div>
        {children}
      </div>
    </TimelineContext.Provider>
  );
}

interface TimelineNodeProps {
  /** tailwind `top-*` class that aligns the node with the item's first line */
  topClass?: string;
  small?: boolean;
}

/** Glowing node; lights up once the drawn line reaches it. */
export function TimelineNode({ topClass = 'top-0', small = false }: TimelineNodeProps) {
  const { progress, containerRef, reduced } = useTimeline();
  const nodeRef = useRef<HTMLSpanElement>(null);
  const thresholdRef = useRef(0);
  const [lit, setLit] = useState(reduced);

  const measure = useCallback(() => {
    const container = containerRef.current;
    const node = nodeRef.current;
    if (!container || !node) return;
    const containerRect = container.getBoundingClientRect();
    const nodeRect = node.getBoundingClientRect();
    if (containerRect.height <= 0) return;
    const centerY = nodeRect.top + nodeRect.height * HALF - containerRect.top;
    thresholdRef.current = centerY / containerRect.height;
    setLit(reduced || progress.get() >= thresholdRef.current);
  }, [containerRef, progress, reduced]);

  useEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container) return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [containerRef, measure]);

  useMotionValueEvent(progress, 'change', (value) => {
    setLit(reduced || value >= thresholdRef.current);
  });

  const dot = small ? 'h-2 w-2' : 'h-3.5 w-3.5';
  const ring = small ? 'h-[14px] w-[14px]' : 'h-[22px] w-[22px]';

  return (
    <span
      ref={nodeRef}
      aria-hidden="true"
      data-lit={lit}
      className={`absolute left-0 flex w-[22px] items-center justify-center ${topClass}`}
    >
      {lit && (
        <span
          className={`node-ping absolute rounded-full border border-accent/70 md:hidden ${ring}`}
        />
      )}
      <span
        className={`relative flex items-center justify-center rounded-full border bg-bg transition-[border-color,box-shadow] duration-500 ${ring} ${
          lit
            ? 'border-accent shadow-[0_0_20px_4px_rgba(198,255,61,0.45)]'
            : 'border-white/15 shadow-none'
        }`}
      >
        <span
          className={`rounded-full bg-accent transition-[transform,opacity] duration-500 ${dot} ${
            lit ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
          }`}
        />
      </span>
    </span>
  );
}

interface TimelineRevealProps {
  children: ReactNode;
  className?: string;
}

/**
 * Slides content in from the right as it enters view (static when reduced motion).
 * Phones: the card swings in around the Y axis (perspective) and de-blurs.
 */
export function TimelineReveal({ children, className }: TimelineRevealProps) {
  const reduced = usePrefersReducedMotion();
  const isPhone = useIsPhone();
  const phone3d = Boolean(isPhone) && !reduced;
  return (
    <motion.div
      className={className}
      style={phone3d ? { transformOrigin: '0% 50%' } : undefined}
      initial={
        phone3d
          ? {
              opacity: 0,
              x: REVEAL_OFFSET_PX,
              rotateY: PHONE_FLIP_DEG,
              filter: `blur(${PHONE_BLUR_PX}px)`,
              transformPerspective: PHONE_PERSPECTIVE_PX,
            }
          : { opacity: 0, x: reduced ? 0 : REVEAL_OFFSET_PX }
      }
      whileInView={
        phone3d
          ? { opacity: 1, x: 0, rotateY: 0, filter: 'blur(0px)', transformPerspective: PHONE_PERSPECTIVE_PX }
          : { opacity: 1, x: 0 }
      }
      viewport={{ once: true, margin: REVEAL_MARGIN }}
      transition={{ duration: reduced ? 0 : REVEAL_DURATION_S, ease: EASE_OUT_EXPO }}
    >
      {children}
    </motion.div>
  );
}
