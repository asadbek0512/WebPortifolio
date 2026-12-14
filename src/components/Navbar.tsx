'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import PerfToggle from '@/components/PerfToggle';
import Logo from '@/components/Logo';
import { SocialButton } from '@/components/SocialLinks';
import { CONTACT_LINKS } from '@/data/contact';
import { scrollToTarget, setScrollLocked } from '@/components/SmoothScroll';
import { haptic, HAPTIC_SELECT_MS, HAPTIC_TAP_MS } from '@/lib/haptics';

const HIDE_SCROLL_THRESHOLD_PX = 100;
const SCROLLED_THRESHOLD_PX = 50;
// a thin horizontal band at the viewport middle decides which section is "current"
const ACTIVE_BAND_ROOT_MARGIN = '-45% 0px -54% 0px';
const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled])';
const DESKTOP_NAV_QUERY = '(min-width: 768px)';
const SHEET_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const SHEET_FADE_S = 0.28;
const SHEET_ITEM_S = 0.5;
const SHEET_STAGGER_S = 0.055;
const SHEET_ITEM_RISE_PX = 26;
const SHEET_ITEM_TILT_DEG = -52;
const SHEET_PERSPECTIVE_PX = 700;
const SHEET_BLUR_PX = 8;
const SHEET_FOCUS_DELAY_MS = 60;
const PAD_WIDTH = 2;
const FOCUS_RING_SHEET =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg';
const LANGUAGE_CHOICES = [
  { code: 'en', flag: '🇬🇧', name: 'English' },
  { code: 'kr', flag: '🇰🇷', name: '한국어' },
  { code: 'uz', flag: '🇺🇿', name: "O'zbek" },
] as const;

/** Sections that have no nav link of their own highlight the nearest link. */
const SECTION_TO_NAV_KEY: Readonly<Record<string, string>> = {
  home: 'home',
  about: 'about',
  stack: 'stack',
  projects: 'projects',
  experience: 'experience',
  education: 'experience',
  contact: 'contact',
};

export default function Navbar() {
  const { t, locale, setLocale } = useLanguage();

  const navLinks = [
    { href: '#home', label: t('nav.home'), key: 'home' },
    { href: '#about', label: t('nav.about'), key: 'about' },
    { href: '#projects', label: t('nav.projects'), key: 'projects' },
    { href: '#stack', label: t('nav.stack'), key: 'stack' },
    { href: '#experience', label: t('nav.experience'), key: 'experience' },
  ];
  const [isVisible, setIsVisible] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeKey, setActiveKey] = useState('home');
  const lastScrollYRef = useRef(0);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setIsScrolled(currentScrollY > SCROLLED_THRESHOLD_PX);
      const scrollingDown = currentScrollY > lastScrollYRef.current;
      setIsVisible(!(scrollingDown && currentScrollY > HIDE_SCROLL_THRESHOLD_PX));
      lastScrollYRef.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // active-section highlight
  useEffect(() => {
    const sections = Object.keys(SECTION_TO_NAV_KEY)
      .map((id) => document.getElementById(id))
      .filter((node): node is HTMLElement => node !== null);
    if (sections.length === 0) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveKey(SECTION_TO_NAV_KEY[entry.target.id] ?? 'home');
        });
      },
      { rootMargin: ACTIVE_BAND_ROOT_MARGIN },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const closeMenu = useCallback((restoreFocus: boolean) => {
    setIsMobileMenuOpen(false);
    if (restoreFocus) toggleRef.current?.focus();
  }, []);

  // full-screen menu: lock page scroll, ESC closes, Tab stays inside, leaving mobile width closes it
  useEffect(() => {
    if (!isMobileMenuOpen) return undefined;

    setScrollLocked(true);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
        return;
      }
      if (event.key !== 'Tab') return;
      const sheetFocusable = Array.from(sheetRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? []);
      const focusable = toggleRef.current ? [toggleRef.current, ...sheetFocusable] : sheetFocusable;
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;
      if (event.shiftKey && current === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && current === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const desktopQuery = window.matchMedia(DESKTOP_NAV_QUERY);
    const handleViewportChange = (event: MediaQueryListEvent) => {
      if (event.matches) closeMenu(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    desktopQuery.addEventListener('change', handleViewportChange);
    // move focus into the sheet once it has mounted
    const focusTimer = window.setTimeout(
      () => sheetRef.current?.querySelector<HTMLElement>('a[href]')?.focus(),
      SHEET_FOCUS_DELAY_MS,
    );

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      desktopQuery.removeEventListener('change', handleViewportChange);
      setScrollLocked(false);
    };
  }, [isMobileMenuOpen, closeMenu]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    scrollToTarget(href);
    closeMenu(false);
  };

  return (
    <>
      <motion.header
        className="fixed inset-x-0 top-0 z-[1000] flex justify-center px-3 pt-[max(1rem,env(safe-area-inset-top))] md:pt-5"
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: isVisible || isMobileMenuOpen ? 0 : -100, opacity: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        onFocusCapture={() => setIsVisible(true)}
      >
        <nav aria-label={t('nav.primary_label')} className="w-full max-w-4xl">
        <div
          className={`flex w-full items-center justify-between rounded-full px-3 py-2 pl-5 transition-all duration-500 md:px-3 ${
            isScrolled ? 'glass-strong glass-keep' : 'glass glass-keep'
          }`}
        >
          {/* Logo */}
          <a href="#home" onClick={(e) => handleNavClick(e, '#home')} aria-label={`AK — ${t('nav.home')}`}>
            <Logo size="sm" />
          </a>

          {/* Desktop Links */}
          <div className="hidden items-center gap-1 md:flex">
            {navLinks.map((link) => (
              <a
                key={link.key}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                aria-current={activeKey === link.key ? 'location' : undefined}
                className={`rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors duration-200 hover:bg-white/5 hover:text-ink ${
                  activeKey === link.key ? 'bg-white/[0.07] text-accent' : 'text-ink/75'
                }`}
              >
                {link.label}
              </a>
            ))}
            <div className="mx-1.5">
              <LanguageSwitcher variant="small" />
            </div>
            <a
              href="#contact"
              onClick={(e) => handleNavClick(e, '#contact')}
              aria-current={activeKey === 'contact' ? 'location' : undefined}
              className="rounded-full bg-accent px-5 py-2.5 text-[13px] font-semibold text-bg shadow-accent-glow transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.97]"
            >
              {t('nav.contact')}
            </a>
          </div>

            {/* Mobile menu toggle */}
            <button
              ref={toggleRef}
              type="button"
              className="press flex h-11 w-11 items-center justify-center rounded-full text-ink transition-colors hover:text-accent md:hidden"
              onClick={() => {
                haptic(HAPTIC_SELECT_MS);
                setIsMobileMenuOpen((open) => !open);
              }}
              aria-label={isMobileMenuOpen ? t('nav.menu_close') : t('nav.menu_open')}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-menu"
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                {isMobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7h16M4 12h16M4 17h10" />
                )}
              </svg>
            </button>
        </div>
        </nav>
      </motion.header>

      {/* full-screen glass sheet (phones) */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            id="mobile-menu"
            ref={sheetRef}
            role="dialog"
            aria-label={t('nav.primary_label')}
            className="fixed inset-0 z-[999] flex flex-col overflow-y-auto overscroll-contain bg-[rgba(5,7,10,0.78)] px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[calc(max(1rem,env(safe-area-inset-top))+5.25rem)] backdrop-blur-2xl backdrop-saturate-150 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: SHEET_FADE_S, ease: 'easeOut' }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
              style={{
                background:
                  'radial-gradient(70% 40% at 90% 0%, rgba(198,255,61,0.14), transparent 70%),' +
                  'radial-gradient(60% 40% at 0% 100%, rgba(45,224,196,0.12), transparent 70%)',
              }}
            >
              <span className="aurora-blob aurora-blob-a -right-20 top-[18%] h-72 w-72 bg-accent/20" />
              <span className="aurora-blob aurora-blob-b -left-24 bottom-[8%] h-80 w-80 bg-[#2DE0C4]/18" />
            </div>
            <motion.ul
              className="flex flex-col"
              style={{ perspective: SHEET_PERSPECTIVE_PX }}
              initial="hidden"
              animate="visible"
              variants={{ hidden: {}, visible: { transition: { staggerChildren: SHEET_STAGGER_S } } }}
            >
              {navLinks.map((link, index) => (
                <motion.li
                  key={link.key}
                  style={{ transformOrigin: '50% 0%' }}
                  variants={{
                    hidden: {
                      opacity: 0,
                      y: SHEET_ITEM_RISE_PX,
                      rotateX: SHEET_ITEM_TILT_DEG,
                      filter: `blur(${SHEET_BLUR_PX}px)`,
                    },
                    visible: {
                      opacity: 1,
                      y: 0,
                      rotateX: 0,
                      filter: 'blur(0px)',
                      transition: { duration: SHEET_ITEM_S, ease: SHEET_EASE },
                    },
                  }}
                >
                  <a
                    href={link.href}
                    onClick={(e) => {
                      haptic(HAPTIC_TAP_MS);
                      handleNavClick(e, link.href);
                    }}
                    aria-current={activeKey === link.key ? 'location' : undefined}
                    className={`press group flex min-h-[3.5rem] items-center gap-4 border-b border-white/[0.08] py-2.5 text-[clamp(1.6rem,8vw,2.1rem)] font-semibold leading-none tracking-[-0.03em] transition-colors [@media(max-height:700px)]:min-h-[3rem] ${FOCUS_RING_SHEET} ${
                      activeKey === link.key ? 'text-accent' : 'text-ink'
                    }`}
                  >
                    <span className="w-7 shrink-0 font-body text-[12px] font-normal tracking-wider text-accent/70">
                      {String(index + 1).padStart(PAD_WIDTH, '0')}
                    </span>
                    <span className="flex-1">{link.label}</span>
                    <svg className="h-5 w-5 shrink-0 text-ink/30 transition-transform group-active:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </a>
                </motion.li>
              ))}
            </motion.ul>

            <a
              href="#contact"
              onClick={(e) => handleNavClick(e, '#contact')}
              className={`press mt-6 flex min-h-14 items-center justify-center gap-2 rounded-full bg-accent px-6 text-[15px] font-semibold text-bg shadow-accent-glow ${FOCUS_RING_SHEET}`}
            >
              {t('nav.contact')}
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </a>

            <div className="mt-8">
              <p className="mb-3 text-[12px] font-medium uppercase tracking-[0.24em] text-ink/60" id="mobile-language-label">
                {t('languages.select')}
              </p>
              <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="mobile-language-label">
                {LANGUAGE_CHOICES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    lang={lang.code === 'kr' ? 'ko' : lang.code}
                    aria-pressed={locale === lang.code}
                    onClick={() => setLocale(lang.code)}
                    className={`press flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl border px-2 py-2 text-[13px] font-medium transition-colors ${FOCUS_RING_SHEET} ${
                      locale === lang.code
                        ? 'border-accent bg-accent/10 text-accent'
                        : 'border-white/15 bg-white/[0.03] text-ink/80'
                    }`}
                  >
                    <span className="text-xl leading-none" aria-hidden="true">{lang.flag}</span>
                    <span>{lang.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <PerfToggle className="mt-8" focusClassName={FOCUS_RING_SHEET} />

            <ul className="mt-8 flex items-center justify-center gap-3 pt-2">
              {CONTACT_LINKS.map((link) => (
                <li key={link.id}>
                  <SocialButton link={link} className={`h-12 w-12 ${FOCUS_RING_SHEET}`} iconClassName="h-5 w-5" />
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
