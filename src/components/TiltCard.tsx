'use client';

import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { motion, useInView, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { useTiltPermission } from '@/hooks/useDeviceTilt';
import { usePerfTier } from '@/hooks/usePerfTier';
import { readTilt } from '@/lib/deviceTilt';

const TILT_PERSPECTIVE_PX = 900;
const TILT_SPRING = { stiffness: 180, damping: 18, mass: 0.6 };
const HALF = 0.5;
const GYRO_GAIN = 0.5;
const GLOSS_TRAVEL = 38;

interface TiltCardProps {
  maxTiltDeg: number;
  className?: string;
  children: ReactNode;
  /** Mouse hover tilts the card (original desktop behaviour). Phones only need touch + gyro. */
  pointerTilt?: boolean;
  /** Follow the gyroscope when the visitor has enabled it ("Tilt to explore"). */
  gyro?: boolean;
  /** Moving light sheen across the card while it tilts. */
  gloss?: boolean;
}

/**
 * 3D tilt wrapper. Hover (desktop), finger-down position (touch) and device tilt (gyro) all feed the
 * same spring. Children can sit on their own depth plane with `translateZ` (preserve-3d).
 */
export default function TiltCard({
  maxTiltDeg,
  className,
  children,
  pointerTilt = true,
  gyro = false,
  gloss = false,
}: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReduced = usePrefersReducedMotion();
  const tier = usePerfTier();
  // minimal tier: no tilt at all; lite: finger / hover tilt only (no gyro polling)
  const reduced = prefersReduced || tier === 'minimal';
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const touchingRef = useRef(false);
  const rotateY = useSpring(useTransform(pointerX, [-HALF, HALF], [-maxTiltDeg, maxTiltDeg]), TILT_SPRING);
  const rotateX = useSpring(useTransform(pointerY, [-HALF, HALF], [maxTiltDeg, -maxTiltDeg]), TILT_SPRING);
  const glossX = useTransform(pointerX, [-HALF, HALF], [`-${GLOSS_TRAVEL}%`, `${GLOSS_TRAVEL}%`]);

  const inView = useInView(ref, { margin: '120px' });
  const permission = useTiltPermission(gyro);
  const gyroEnabled = gyro && !reduced && permission === 'granted' && tier === 'full';

  // gyro → same motion values, only while on screen
  useEffect(() => {
    if (!gyroEnabled || !inView) return undefined;
    let frame = 0;
    const tick = (): void => {
      const tilt = readTilt();
      if (tilt.active && !touchingRef.current) {
        pointerX.set(tilt.x * GYRO_GAIN);
        pointerY.set(tilt.y * GYRO_GAIN);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [gyroEnabled, inView, pointerX, pointerY]);

  const setFromEvent = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    pointerX.set((event.clientX - rect.left) / rect.width - HALF);
    pointerY.set((event.clientY - rect.top) / rect.height - HALF);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (reduced) return;
    if (event.pointerType === 'touch') {
      setFromEvent(event);
      return;
    }
    if (pointerTilt) setFromEvent(event);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (reduced || event.pointerType !== 'touch') return;
    touchingRef.current = true;
    setFromEvent(event);
  };

  const reset = (): void => {
    touchingRef.current = false;
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <div style={{ perspective: TILT_PERSPECTIVE_PX }} className={className}>
      <motion.div
        ref={ref}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={reset}
        onPointerCancel={reset}
        onPointerLeave={reset}
        style={reduced ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className={`relative h-full ${tier === 'full' ? 'will-change-transform' : ''}`}
      >
        {children}
        {gloss && !reduced && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] md:hidden">
            <motion.div
              style={{ x: glossX }}
              className="absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,rgba(255,255,255,0.16)_50%,transparent_65%)] mix-blend-overlay"
            />
          </div>
        )}
      </motion.div>
    </div>
  );
}
