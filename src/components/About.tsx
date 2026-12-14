'use client';

import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import Image from 'next/image';
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import type { Variants } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import AnimatedCounter from '@/components/AnimatedCounter';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const STAGGER_S = 0.12;
const ITEM_DURATION_S = 0.9;
const LINE_DURATION_S = 1.1;
const VIEWPORT_MARGIN = '-80px';

const TILT_MAX_DEG = 9;
const STAT_TILT_MAX_DEG = 12;
const TILT_PERSPECTIVE_PX = 900;
const TILT_SPRING = { stiffness: 180, damping: 18, mass: 0.6 };
const PARALLAX_PX = 46;
const HALF = 0.5;

const PROFILE_SRC = '/profile.jpg';
const PROFILE_SIZES = '(max-width: 768px) 80vw, 460px';

interface StatItem {
  value: number;
  suffix: string;
  labelKey: string;
}

// real figures from the original About section
const STATS: readonly StatItem[] = [
  { value: 2, suffix: '+', labelKey: 'about.stats.years' },
  { value: 20, suffix: '+', labelKey: 'about.stats.projects' },
  { value: 15, suffix: '+', labelKey: 'about.stats.technologies' },
  { value: 100, suffix: '%', labelKey: 'about.stats.satisfaction' },
];

const containerVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: STAGGER_S } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 28, filter: 'blur(8px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: ITEM_DURATION_S, ease: EASE_OUT_EXPO },
  },
};

const lineVariants: Variants = {
  hidden: { y: '110%' },
  visible: { y: '0%', transition: { duration: LINE_DURATION_S, ease: EASE_OUT_EXPO } },
};

export default function About() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  // hydration-safe (framer's hook can differ between server and first client render)
  const prefersReducedMotion = usePrefersReducedMotion();

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start end', 'end start'] });
  const photoY = useTransform(scrollYProgress, [0, 1], [PARALLAX_PX, -PARALLAX_PX]);
  const glowY = useTransform(scrollYProgress, [0, 1], [-PARALLAX_PX, PARALLAX_PX]);

  return (
    <section
      id="about"
      ref={sectionRef}
      className="relative overflow-x-clip px-5 py-16 font-sans md:px-12 md:py-36"
    >
      <motion.div
        aria-hidden="true"
        className="section-glow pointer-events-none absolute inset-0 -z-10"
        style={{
          y: prefersReducedMotion ? 0 : glowY,
          background:
            'radial-gradient(45% 40% at 18% 45%, rgba(198,255,61,0.09), transparent 70%),' +
            'radial-gradient(40% 35% at 85% 70%, rgba(45,224,196,0.07), transparent 70%)',
        }}
      />

      <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-16 lg:gap-24">
        {/* portrait */}
        <motion.div
          style={{ y: prefersReducedMotion ? 0 : photoY }}
          className="mx-auto w-full max-w-[19rem] md:max-w-none"
        >
          <TiltCard maxTiltDeg={TILT_MAX_DEG} className="relative">
            <div
              aria-hidden="true"
              className="absolute -inset-6 -z-10 rounded-[3rem] bg-accent/[0.12] blur-3xl"
            />
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.96 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, margin: VIEWPORT_MARGIN }}
              transition={{ duration: LINE_DURATION_S, ease: EASE_OUT_EXPO }}
              className="glass-strong relative aspect-[4/5] overflow-hidden rounded-[2rem] p-2"
            >
              <div className="relative h-full w-full overflow-hidden rounded-[1.5rem]">
                <ProfileImage alt={t('about.photo_alt')} />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-2 rounded-[1.5rem] bg-gradient-to-t from-bg/80 via-transparent to-transparent"
              />
              <div className="glass absolute bottom-5 left-5 flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-medium text-ink/85">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inset-0 animate-pulse-dot rounded-full bg-accent" />
                  <span className="relative h-2 w-2 rounded-full bg-accent" />
                </span>
                {t('about.location')}
              </div>
            </motion.div>
          </TiltCard>
        </motion.div>

        {/* copy + stats */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: VIEWPORT_MARGIN }}
        >
          <motion.p
            variants={itemVariants}
            className="glass mb-6 inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-[12px] font-medium uppercase tracking-[0.28em] text-ink/75"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(198,255,61,0.9)]" />
            {t('about.eyebrow')}
          </motion.p>

          <h2 className="text-[clamp(2.2rem,5.2vw,4.4rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink">
            <span className="block overflow-hidden pb-[0.1em]">
              <motion.span className="block" variants={lineVariants}>
                {t('about.headline_pre')}
              </motion.span>
            </span>
            <span className="-mb-[0.12em] block overflow-hidden pb-[0.26em]">
              <motion.span className="serif-accent block text-gradient-accent" variants={lineVariants}>
                {t('about.headline_accent')}
              </motion.span>
            </span>
          </h2>

          <motion.p
            variants={itemVariants}
            className="mt-7 max-w-xl text-[15px] leading-relaxed text-ink/70 md:text-[17px]"
          >
            {t('about.description')}
          </motion.p>

          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4">
            {STATS.map((stat) => (
              <motion.div key={stat.labelKey} variants={itemVariants}>
                <TiltCard maxTiltDeg={STAT_TILT_MAX_DEG} className="h-full">
                  <div className="glass group relative h-full overflow-hidden rounded-2xl p-5 transition-[border-color,box-shadow] duration-500 hover:border-accent/50 hover:shadow-accent-glow sm:p-6">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-accent/20 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
                    />
                    <div className="text-[clamp(2rem,4vw,3rem)] font-semibold leading-none tracking-[-0.03em] text-ink">
                      <AnimatedCounter value={stat.value} suffix={stat.suffix} />
                    </div>
                    <div className="mt-3 text-[12px] leading-snug tracking-wide text-ink/55 sm:text-[13px]">
                      {t(stat.labelKey)}
                    </div>
                  </div>
                </TiltCard>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* ───────────────────────── tilt-on-hover wrapper ───────────────────────── */

interface TiltCardProps {
  maxTiltDeg: number;
  className?: string;
  children: ReactNode;
}

function TiltCard({ maxTiltDeg, className, children }: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateY = useSpring(useTransform(pointerX, [-HALF, HALF], [-maxTiltDeg, maxTiltDeg]), TILT_SPRING);
  const rotateX = useSpring(useTransform(pointerY, [-HALF, HALF], [maxTiltDeg, -maxTiltDeg]), TILT_SPRING);

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (prefersReducedMotion || event.pointerType === 'touch') return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    pointerX.set((event.clientX - rect.left) / rect.width - HALF);
    pointerY.set((event.clientY - rect.top) / rect.height - HALF);
  };

  const reset = (): void => {
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <div style={{ perspective: TILT_PERSPECTIVE_PX }} className={className}>
      <motion.div
        ref={ref}
        onPointerMove={handlePointerMove}
        onPointerLeave={reset}
        style={prefersReducedMotion ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="h-full will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}

/* ───────────────────────── portrait with fallback ───────────────────────── */

function ProfileImage({ alt }: { alt: string }) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-[1.5rem] bg-accent/10">
        <span className="serif-accent text-8xl text-accent">A</span>
      </div>
    );
  }

  return (
    <Image
      src={PROFILE_SRC}
      alt={alt}
      fill
      sizes={PROFILE_SIZES}
      className="object-cover object-top"
      onError={() => setHasError(true)}
    />
  );
}
