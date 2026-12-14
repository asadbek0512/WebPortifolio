'use client';

import { useEffect, useRef, useState } from 'react';
import { animate, useInView, useReducedMotion } from 'framer-motion';

const DEFAULT_DURATION_S = 1.8;
const IN_VIEW_MARGIN = '0px 0px -12% 0px';

interface AnimatedCounterProps {
  /** Final value shown once the animation completes. */
  value: number;
  /** Rendered after the number, e.g. `+` or `%`. */
  suffix?: string;
  durationS?: number;
  className?: string;
}

/**
 * Counts up from 0 to `value` the first time it scrolls into view.
 * With reduced motion (and during SSR) the final value is shown immediately.
 */
export default function AnimatedCounter({
  value,
  suffix = '',
  durationS = DEFAULT_DURATION_S,
  className,
}: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const isInView = useInView(ref, { once: true, margin: IN_VIEW_MARGIN });
  const [display, setDisplay] = useState(value);

  // arm the counter: drop to 0 only when motion is allowed
  useEffect(() => {
    setDisplay(prefersReducedMotion === false ? 0 : value);
  }, [prefersReducedMotion, value]);

  useEffect(() => {
    if (prefersReducedMotion !== false || !isInView) return undefined;
    const controls = animate(0, value, {
      duration: durationS,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [isInView, prefersReducedMotion, value, durationS]);

  return (
    <span ref={ref} className={className}>
      {display}
      {suffix}
    </span>
  );
}
