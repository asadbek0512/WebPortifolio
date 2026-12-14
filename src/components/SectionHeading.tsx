'use client';

import { MotionConfig, motion } from 'framer-motion';
import type { Variants } from 'framer-motion';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const STAGGER_S = 0.12;
const LINE_DURATION_S = 1.1;
const ITEM_DURATION_S = 0.9;
const VIEWPORT_MARGIN = '-80px';

const eyebrowVariants: Variants = {
  hidden: { opacity: 0, y: 24, filter: 'blur(8px)' },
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

interface SectionHeadingProps {
  eyebrow: string;
  pre: string;
  accent: string;
  className?: string;
}

/** Eyebrow pill + sans headline with an italic-serif lime accent line. */
export default function SectionHeading({ eyebrow, pre, accent, className = '' }: SectionHeadingProps) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className={className}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: VIEWPORT_MARGIN }}
        transition={{ staggerChildren: STAGGER_S }}
      >
        <motion.p
          variants={eyebrowVariants}
          className="glass mb-5 inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-[12px] font-medium uppercase tracking-[0.28em] text-ink/75"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(198,255,61,0.9)]" />
          {eyebrow}
        </motion.p>
        <h2 className="break-keep text-[clamp(2.1rem,5.6vw,4.4rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink">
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
    </MotionConfig>
  );
}
