'use client';

import { motion } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import { CONTACT_LINKS } from '@/data/contact';
import Logo from '@/components/Logo';
import { SocialButton } from '@/components/SocialLinks';
import PerfToggle from '@/components/PerfToggle';
import { scrollToTarget } from '@/components/SmoothScroll';
import { useIsPhone } from '@/hooks/useIsPhone';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { haptic, HAPTIC_SELECT_MS } from '@/lib/haptics';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const WORDMARK_DURATION_S = 1.4;
const WORDMARK_OFFSET_PX = 60;
const ACCENT = '#C6FF3D';
const VIEWPORT_MARGIN = '-60px';
const TOP_TARGET = '#home';
const PHONE_WORDMARK_TILT_DEG = 24;
const PHONE_PERSPECTIVE_PX = 700;
const PRESS_SPRING = { type: 'spring', stiffness: 520, damping: 22, mass: 0.7 } as const;
const PRESS_SCALE = 0.94;

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg';

const NAV_ITEMS = [
  { id: 'about', labelKey: 'nav.about' },
  { id: 'projects', labelKey: 'nav.projects' },
  { id: 'stack', labelKey: 'nav.stack' },
  { id: 'experience', labelKey: 'nav.experience' },
  { id: 'contact', labelKey: 'nav.contact' },
] as const;

export default function Footer() {
  const { t } = useLanguage();
  const reduced = usePrefersReducedMotion();
  const isPhone = useIsPhone();
  const phone3d = Boolean(isPhone) && !reduced;
  const currentYear = new Date().getFullYear();

  const handleNavClick = (event: React.MouseEvent<HTMLAnchorElement>, href: string): void => {
    event.preventDefault();
    scrollToTarget(href);
  };

  return (
    <footer className="relative overflow-x-clip border-t border-white/10 px-5 pt-12 font-sans md:px-12 md:pt-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/60 to-transparent"
      />
      {/* phones: aurora glow rising behind the wordmark */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-72 overflow-hidden md:hidden">
        <span className="aurora-blob aurora-blob-a -left-16 bottom-[-4rem] h-60 w-60 bg-accent/25" />
        <span className="aurora-blob aurora-blob-b -right-16 bottom-[-3rem] h-56 w-56 bg-[#2DE0C4]/20" />
      </div>

      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-7 md:flex-row md:items-start md:justify-between md:gap-10">
          <div className="space-y-3">
            <a
              href={TOP_TARGET}
              onClick={(event) => handleNavClick(event, TOP_TARGET)}
              aria-label={`AK — ${t('nav.home')}`}
              className={`inline-block rounded-md ${FOCUS_RING}`}
            >
              <Logo size="sm" />
            </a>
            <p className="text-[14px] text-ink/60">{t('footer.full_stack_dev')}</p>
            <p className="flex items-center gap-2 text-[14px] text-accent">
              <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(198,255,61,0.9)]" />
              {t('footer.seoul_korea')}
            </p>
          </div>

          <nav aria-label={t('footer.navigate')}>
            <ul className="-mx-3 flex flex-wrap gap-y-0.5 md:mx-0 md:max-w-md md:justify-end md:gap-x-7 md:gap-y-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    onClick={(event) => handleNavClick(event, `#${item.id}`)}
                    className={`press inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-3 text-[15px] text-ink/65 transition-colors duration-200 hover:text-accent md:justify-start md:px-0 ${FOCUS_RING}`}
                  >
                    {t(item.labelKey)}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <ul className="flex gap-2.5">
            {CONTACT_LINKS.map((link) => (
              <li key={link.id} className="shrink-0">
                <SocialButton link={link} className={`h-11 w-11 ${FOCUS_RING}`} iconClassName="h-[18px] w-[18px]" />
              </li>
            ))}
          </ul>
        </div>

        <PerfToggle className="mt-8 md:mt-10" focusClassName={FOCUS_RING} />

        {/* wordmark */}
        <motion.p
          aria-hidden="true"
          className="mt-10 select-none whitespace-nowrap text-center font-semibold leading-[0.85] tracking-[-0.05em] md:mt-20"
          style={{
            fontSize: 'clamp(3.4rem, 19vw, 14rem)',
            backgroundImage: 'linear-gradient(to bottom, rgba(242,245,240,0.92) 15%, rgba(242,245,240,0) 92%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
          }}
          initial={{
            opacity: 0,
            y: reduced ? 0 : WORDMARK_OFFSET_PX,
            ...(phone3d ? { rotateX: PHONE_WORDMARK_TILT_DEG, transformPerspective: PHONE_PERSPECTIVE_PX } : {}),
          }}
          whileInView={{
            opacity: 1,
            y: 0,
            ...(phone3d ? { rotateX: 0, transformPerspective: PHONE_PERSPECTIVE_PX } : {}),
          }}
          viewport={{ once: true, margin: VIEWPORT_MARGIN }}
          transition={{ duration: reduced ? 0 : WORDMARK_DURATION_S, ease: EASE_OUT_EXPO }}
        >
          Khusanov<span className="serif-accent" style={{ color: ACCENT, WebkitTextFillColor: ACCENT }}>.</span>
        </motion.p>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/10 pb-[max(1.5rem,calc(env(safe-area-inset-bottom)+0.75rem))] pt-5 text-[13px] text-ink/55 sm:flex-row md:py-6">
          <p>
            © {currentYear} Khusanov Asadbek. {t('footer.copyright')}
          </p>
          <p className="hidden md:block">{t('footer.built_with')}</p>
          <motion.button
            type="button"
            whileTap={{ scale: PRESS_SCALE }}
            transition={PRESS_SPRING}
            onClick={() => {
              haptic(HAPTIC_SELECT_MS);
              scrollToTarget(TOP_TARGET);
            }}
            className={`glass group inline-flex items-center gap-2 rounded-full px-5 py-2 text-[12px] font-medium uppercase tracking-[0.2em] text-ink/80 transition-colors hover:border-accent/60 hover:text-accent ${FOCUS_RING}`}
          >
            {t('footer.back_to_top')}
            <svg
              className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 19V5M6 11l6-6 6 6" />
            </svg>
          </motion.button>
        </div>
      </div>
    </footer>
  );
}
