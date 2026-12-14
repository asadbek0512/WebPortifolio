'use client';

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import type { PanInfo } from 'framer-motion';
import { setScrollLocked } from '@/components/SmoothScroll';
import TechMarquee from '@/components/TechMarquee';
import { haptic, HAPTIC_SELECT_MS } from '@/lib/haptics';
import type { ProjectView } from '@/lib/projectsShowcase';

const SHEET_Z_INDEX = 1100;
const DISMISS_DISTANCE_PX = 110;
const DISMISS_VELOCITY = 600;
const SHEET_SPRING = { type: 'spring', stiffness: 260, damping: 30 } as const;
const FADE_S = 0.25;
const FOCUSABLE = 'a[href], button:not([disabled])';
const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

interface ProjectSheetProps {
  project: ProjectView | null;
  closeLabel: string;
  techLabel: string;
  onClose: () => void;
}

/** Bottom sheet with the long description. Portaled to <body>: scenes are transformed, which would trap `fixed`. */
export default function ProjectSheet({ project, closeLabel, techLabel, onClose }: ProjectSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const open = project !== null;

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement as HTMLElement | null;
    setScrollLocked(true);
    haptic(HAPTIC_SELECT_MS);
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !sheetRef.current) return;
      const items = Array.from(sheetRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      setScrollLocked(false);
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  const handleDragEnd = (_event: PointerEvent | MouseEvent | TouchEvent, info: PanInfo): void => {
    if (info.offset.y > DISMISS_DISTANCE_PX || info.velocity.y > DISMISS_VELOCITY) onClose();
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {project && (
        <motion.div
          key={project.id}
          className="fixed inset-0 flex items-end"
          style={{ zIndex: SHEET_Z_INDEX }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: FADE_S }}
        >
          <button
            type="button"
            aria-label={closeLabel}
            tabIndex={-1}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <motion.div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label={project.title}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={handleDragEnd}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={SHEET_SPRING}
            className="relative max-h-[86svh] w-full overflow-y-auto overscroll-contain rounded-t-[2rem] border border-b-0 border-white/12 bg-[#0a0e14] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 font-sans text-ink shadow-[0_-30px_80px_rgba(0,0,0,0.7)]"
          >
            <div aria-hidden="true" className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-white/25" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-40 rounded-t-[2rem]"
              style={{ background: `radial-gradient(60% 100% at 50% 0%, ${project.accent}33, transparent)` }}
            />
            <div className="relative flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.24em]" style={{ color: project.accent }}>
                  {project.category}
                </p>
                <h3 className="serif-accent break-keep text-[2.4rem] leading-[1.02] text-ink">{project.title}</h3>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label={closeLabel}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-ink ${FOCUS_RING}`}
              >
                <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeWidth={2} d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <p className="relative mt-4 break-keep text-[15px] leading-relaxed text-ink/75">{project.fullDesc}</p>
            <div className="relative mt-5">
              <TechMarquee technologies={project.technologies} label={techLabel} accent={project.accent} running={false} still />
            </div>
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`relative mt-6 flex min-h-[3.25rem] items-center justify-center gap-2 rounded-full bg-accent px-6 text-[13px] font-semibold uppercase tracking-[0.14em] text-background ${FOCUS_RING}`}
            >
              {project.liveLabel}
              <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 17L17 7M9 7h8v8" />
              </svg>
            </a>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
