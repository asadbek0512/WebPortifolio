'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import Logo from '@/components/Logo';
import { scrollToTarget } from '@/components/SmoothScroll';

const HIDE_SCROLL_THRESHOLD_PX = 100;
const SCROLLED_THRESHOLD_PX = 50;
// a thin horizontal band at the viewport middle decides which section is "current"
const ACTIVE_BAND_ROOT_MARGIN = '-45% 0px -54% 0px';
const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled])';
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
  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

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

  // mobile menu: click-outside, ESC to close, focus trap
  useEffect(() => {
    if (!isMobileMenuOpen) return undefined;

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        closeMenu(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
        return;
      }
      if (event.key !== 'Tab' || !menuRef.current) return;
      const focusable = Array.from(menuRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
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

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    // move focus into the panel once it has mounted
    panelRef.current?.querySelector<HTMLElement>('a[href]')?.focus();

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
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
        className="fixed inset-x-0 top-0 z-[1000] flex justify-center px-3 pt-4 md:pt-5"
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: isVisible ? 0 : -100, opacity: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        onFocusCapture={() => setIsVisible(true)}
      >
        <nav aria-label={t('nav.primary_label')} className="w-full max-w-4xl">
        <div
          className={`flex w-full items-center justify-between rounded-full px-3 py-2 pl-5 transition-all duration-500 md:px-3 ${
            isScrolled ? 'glass-strong' : 'glass'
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

            {/* Mobile Hamburger */}
            <div className="md:hidden relative" ref={menuRef}>
              <button
                ref={toggleRef}
                type="button"
                className="flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:text-accent"
                onClick={() => setIsMobileMenuOpen((open) => !open)}
                aria-label={isMobileMenuOpen ? t('nav.menu_close') : t('nav.menu_open')}
                aria-expanded={isMobileMenuOpen}
                aria-controls="mobile-menu"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  {isMobileMenuOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>

              {/* Dropdown Menu */}
              <AnimatePresence>
                {isMobileMenuOpen && (
                  <motion.div
                    id="mobile-menu"
                    ref={panelRef}
                    className="glass-strong !bg-[rgba(8,11,16,0.97)] absolute right-0 top-[56px] z-[999] w-[230px] overflow-hidden rounded-2xl py-2"
                    initial={{ opacity: 0, y: -8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                  >
                    {navLinks.map((link, index) => (
                      <a
                        key={link.key}
                        href={link.href}
                        onClick={(e) => handleNavClick(e, link.href)}
                        aria-current={activeKey === link.key ? 'location' : undefined}
                        className={`block px-5 py-3 text-[13px] tracking-[1.5px] transition-colors hover:bg-white/5 hover:text-accent ${
                          activeKey === link.key ? 'text-accent' : 'text-ink/85'
                        }`}
                        style={{
                          borderBottom: index < navLinks.length - 1 ? '1px solid rgba(255,255,255,0.07)' : 'none',
                        }}
                      >
                        {link.label}
                      </a>
                    ))}
                    <a
                      href="#contact"
                      onClick={(e) => handleNavClick(e, '#contact')}
                      className="block px-5 py-3 text-[13px] font-semibold tracking-[1.5px] text-accent transition-colors hover:bg-white/5"
                      style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}
                    >
                      {t('nav.contact')}
                    </a>
                    
                    {/* Languages Section */}
                    <div className="px-5 py-3">
                      <div className="mb-3 text-[11px] uppercase tracking-[3px] text-ink/60" id="mobile-language-label">
                        {t('languages.select')}
                      </div>
                      <div className="flex gap-2" role="group" aria-labelledby="mobile-language-label">
                        {LANGUAGE_CHOICES.map((lang) => (
                          <button
                            key={lang.code}
                            type="button"
                            aria-label={lang.name}
                            aria-pressed={locale === lang.code}
                            onClick={() => setLocale(lang.code)}
                            className={`flex-1 flex items-center justify-center px-3 py-2 rounded border transition-all ${
                              locale === lang.code
                                ? 'border-accent bg-accent/10'
                                : 'border-white/15 hover:border-accent'
                            }`}
                          >
                            <span className="text-xl" aria-hidden="true">{lang.flag}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
        </div>
        </nav>
      </motion.header>
    </>
  );
}
