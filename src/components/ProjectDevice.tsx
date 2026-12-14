'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import type { TargetAndTransition } from 'framer-motion';
import TiltCard from '@/components/TiltCard';
import { PROJECT_BLUR } from '@/data/projectBlur';
import { usePageVisible } from '@/hooks/usePageVisible';
import { usePerfTier } from '@/hooks/usePerfTier';
import { haptic, HAPTIC_TAP_MS } from '@/lib/haptics';
import type { ProjectView } from '@/lib/projectsShowcase';

const CYCLE_INTERVAL_MS = 3400;
const LAYER_COUNT = 3;
const TILT_MAX_DEG = 11;
const DECK_SPRING = { type: 'spring', stiffness: 120, damping: 18, mass: 0.9 } as const;
const REDUCED_TRANSITION = { duration: 0 } as const;
const IMAGE_QUALITY = 70;
const BROWSER_SIZES = '(max-width: 767px) 90vw, 420px';
const PHONE_SIZES = '(max-width: 767px) 44vw, 220px';

type Rank = 0 | 1 | 2;

/** Pose of each deck layer by rank (0 = in front). Browser: fan up and back. Phone: fan sideways. */
const BROWSER_POSES: Record<Rank, TargetAndTransition> = {
  0: { x: '0%', y: '0cqh', z: 0, rotateZ: 0, scale: 1, opacity: 1 },
  1: { x: '6%', y: '-9cqh', z: -70, rotateZ: 2.5, scale: 0.94, opacity: 0.8 },
  2: { x: '-6%', y: '-17cqh', z: -140, rotateZ: -2.5, scale: 0.88, opacity: 0.5 },
};
const PHONE_POSES: Record<Rank, TargetAndTransition> = {
  0: { x: '0%', y: '0%', z: 0, rotateZ: 0, scale: 1, opacity: 1 },
  1: { x: '52%', y: '4%', z: -80, rotateZ: 9, scale: 0.86, opacity: 0.88 },
  2: { x: '-52%', y: '4%', z: -80, rotateZ: -9, scale: 0.86, opacity: 0.88 },
};

const rankOf = (layer: number, cycle: number): Rank => ((((layer - cycle) % LAYER_COUNT) + LAYER_COUNT) % LAYER_COUNT) as Rank;

function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
}

interface ScreenProps {
  project: ProjectView;
  layer: number;
  loadImage: boolean;
  front: boolean;
  sizes: string;
  /** Screenshot alt text; only the front layer is announced. */
  alt: string;
}

function Screen({ project, layer, loadImage, front, sizes, alt }: ScreenProps) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ background: `linear-gradient(135deg, ${project.tint[0]}, ${project.tint[1]})` }}
    >
      {failed ? (
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center text-[4rem] font-semibold text-accent/25"
        >
          {project.title.charAt(0)}
        </span>
      ) : (
        loadImage && (
          <Image
            src={project.images[layer]}
            alt={front ? alt : ''}
            fill
            sizes={sizes}
            quality={IMAGE_QUALITY}
            loading="lazy"
            placeholder={PROJECT_BLUR[project.images[layer]] ? 'blur' : 'empty'}
            blurDataURL={PROJECT_BLUR[project.images[layer]]}
            onError={() => setFailed(true)}
            className="object-cover object-top"
          />
        )
      )}
    </div>
  );
}

interface FrameProps {
  project: ProjectView;
  children: ReactNode;
}

function BrowserFrame({ project, children }: FrameProps) {
  return (
    <div className="pj-browser overflow-hidden rounded-[0.9rem] border border-white/15 bg-[#0b0f15] shadow-[0_24px_50px_-12px_rgba(0,0,0,0.85)]">
      <div className="flex h-[1.15rem] items-center gap-1.5 border-b border-white/10 bg-white/[0.06] px-2">
        <span className="h-1.5 w-1.5 rounded-full bg-[#ff5f57]" />
        <span className="h-1.5 w-1.5 rounded-full bg-[#febc2e]" />
        <span className="h-1.5 w-1.5 rounded-full bg-[#28c840]" />
        <span className="ml-1.5 min-w-0 flex-1 truncate rounded-full bg-black/40 px-2 text-center text-[8px] leading-[0.9rem] tracking-wide text-ink/55">
          {hostOf(project.url)}
        </span>
      </div>
      <div className="relative min-h-0 w-full flex-1">{children}</div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.1),transparent_32%,transparent_70%,rgba(255,255,255,0.04))]"
      />
    </div>
  );
}

function PhoneFrame({ children }: FrameProps) {
  return (
    <div className="pj-phone relative rounded-[1.7rem] border border-white/20 bg-[#0b0f15] p-[0.28rem] shadow-[0_24px_50px_-12px_rgba(0,0,0,0.85),inset_0_0_0_1px_rgba(255,255,255,0.06)]">
      <div className="relative h-full w-full overflow-hidden rounded-[1.45rem] bg-black">{children}</div>
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-[0.62rem] h-[0.7rem] w-[26%] -translate-x-1/2 rounded-full bg-black shadow-[0_0_0_1px_rgba(255,255,255,0.08)]"
      />
      <span aria-hidden="true" className="absolute -right-[2px] top-[22%] h-[12%] w-[2px] rounded-r bg-white/25" />
      <span aria-hidden="true" className="absolute -left-[2px] top-[18%] h-[7%] w-[2px] rounded-l bg-white/25" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(120deg,rgba(255,255,255,0.14),transparent_30%,transparent_72%,rgba(255,255,255,0.05))]"
      />
    </div>
  );
}

interface ProjectDeviceProps {
  project: ProjectView;
  /** Scene is the one in front: cycles screenshots and floats. */
  active: boolean;
  /** Mount the screenshots (current ± 1 scenes only). */
  loadImages: boolean;
  reduceMotion: boolean;
  nextLabel: string;
}

/**
 * Hero visual: a realistic device frame (browser window or phone) with the project's three screenshots
 * as a fanned deck. The front layer shuffles to the back every few seconds (or on tap); gyro / finger
 * tilt comes from `TiltCard`. Transform / opacity only.
 */
export default function ProjectDevice({ project, active, loadImages, reduceMotion, nextLabel }: ProjectDeviceProps) {
  const [cycle, setCycle] = useState(0);
  // lite / minimal: decode only the front screenshot (the others load once the deck is tapped / cycled)
  const frugal = usePerfTier() !== 'full';
  const [seenLayers, setSeenLayers] = useState<ReadonlySet<number>>(() => new Set([0]));
  const pageVisible = usePageVisible();
  const isPhone = project.device === 'phone';
  const poses = isPhone ? PHONE_POSES : BROWSER_POSES;
  const sizes = isPhone ? PHONE_SIZES : BROWSER_SIZES;

  const advance = useCallback(() => setCycle((value) => value + 1), []);

  useEffect(() => {
    if (!active || reduceMotion || frugal || !pageVisible) return undefined;
    const timer = window.setInterval(advance, CYCLE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [active, reduceMotion, frugal, pageVisible, advance, cycle]);

  const handleTap = (): void => {
    haptic(HAPTIC_TAP_MS);
    advance();
  };

  // paint order: back to front, so the front layer is always last in the DOM
  const layerOrder = [0, 1, 2].sort((a, b) => rankOf(b, cycle) - rankOf(a, cycle));
  const frontLayer = ((cycle % LAYER_COUNT) + LAYER_COUNT) % LAYER_COUNT;
  useEffect(() => {
    setSeenLayers((previous) => (previous.has(frontLayer) ? previous : new Set(previous).add(frontLayer)));
  }, [frontLayer]);
  const shouldLoadLayer = (layer: number): boolean => loadImages && (!frugal || seenLayers.has(layer));

  return (
    <div className="pj-hero relative min-h-0 flex-1" data-device={project.device}>
      <div aria-hidden="true" className="pj-floor" style={{ background: `radial-gradient(closest-side, ${project.accent}aa, transparent)` }} />
      <TiltCard maxTiltDeg={TILT_MAX_DEG} gyro className="relative h-full w-full">
        <div className="pj-float absolute inset-0 [transform-style:preserve-3d]">
          {layerOrder.map((layer) => {
            const rank = rankOf(layer, cycle);
            return (
              <div
                key={layer}
                className="absolute inset-x-0 bottom-[5%] flex justify-center [transform-style:preserve-3d]"
                style={{ top: isPhone ? '0%' : 'auto', alignItems: isPhone ? 'center' : 'flex-end' }}
              >
                <motion.div
                  className="relative [transform-style:preserve-3d]"
                  initial={false}
                  animate={poses[rank]}
                  transition={reduceMotion ? REDUCED_TRANSITION : DECK_SPRING}
                  style={{ zIndex: LAYER_COUNT - rank }}
                >
                  {isPhone ? (
                    <PhoneFrame project={project}>
                      <Screen
                        project={project}
                        layer={layer}
                        loadImage={shouldLoadLayer(layer)}
                        front={rank === 0}
                        sizes={sizes}
                        alt={`${project.title} ${layer + 1}/${LAYER_COUNT}`}
                      />
                    </PhoneFrame>
                  ) : (
                    <BrowserFrame project={project}>
                      <Screen
                        project={project}
                        layer={layer}
                        loadImage={shouldLoadLayer(layer)}
                        front={rank === 0}
                        sizes={sizes}
                        alt={`${project.title} ${layer + 1}/${LAYER_COUNT}`}
                      />
                    </BrowserFrame>
                  )}
                </motion.div>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          onClick={handleTap}
          aria-label={`${nextLabel} (${frontLayer + 1}/${LAYER_COUNT})`}
          className="absolute inset-0 z-10 rounded-3xl [transform:translateZ(1px)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-accent"
        />
      </TiltCard>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 flex justify-center gap-1.5">
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            className={`h-1 rounded-full transition-all duration-500 ${
              dot === frontLayer ? 'w-5 bg-accent' : 'w-1.5 bg-white/25'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
