'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import Logo from '@/components/Logo';
import { scrollToTarget } from '@/components/SmoothScroll';

const HIDE_SCROLL_THRESHOLD_PX = 100;
const SCROLLED_THRESHOLD_PX = 50;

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
  const [lastScrollY, setLastScrollY] = useState(0);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setIsScrolled(currentScrollY > SCROLLED_THRESHOLD_PX);
      
      if (currentScrollY > lastScrollY && currentScrollY > HIDE_SCROLL_THRESHOLD_PX) {
        setIsVisible(false);
      } else {
        setIsVisible(true);
      }
      setLastScrollY(currentScrollY);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [lastScrollY]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMobileMenuOpen(false);
      }
    };

    if (isMobileMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isMobileMenuOpen]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    scrollToTarget(href);
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      <motion.nav
        className="fixed inset-x-0 top-0 z-[1000] flex justify-center px-3 pt-4 md:pt-5"
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: isVisible ? 0 : -100, opacity: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        <div
          className={`flex w-full max-w-4xl items-center justify-between rounded-full px-3 py-2 pl-5 transition-all duration-500 md:px-3 ${
            isScrolled ? 'glass-strong' : 'glass'
          }`}
        >
          {/* Logo */}
          <a href="#home" onClick={(e) => handleNavClick(e, '#home')} aria-label="Home">
            <Logo size="sm" />
          </a>

          {/* Desktop Links */}
          <div className="hidden items-center gap-1 md:flex">
            {navLinks.map((link) => (
              <a
                key={link.key}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                className="rounded-full px-3.5 py-2 text-[13px] font-medium text-ink/70 transition-colors duration-200 hover:bg-white/5 hover:text-ink"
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
              className="rounded-full bg-accent px-5 py-2.5 text-[13px] font-semibold text-bg shadow-accent-glow transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.97]"
            >
              {t('nav.contact')}
            </a>
          </div>

            {/* Mobile Hamburger */}
            <div className="md:hidden relative" ref={menuRef}>
              <button
                className="flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:text-accent"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label="Toggle menu"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
                    className="glass-strong absolute right-0 top-[56px] z-[999] w-[230px] overflow-hidden rounded-2xl py-2"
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
                        className="block px-5 py-3 text-[13px] tracking-[1.5px] text-ink/85 transition-colors hover:bg-white/5 hover:text-accent"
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
                      <div className="text-[11px] tracking-[3px] text-ink/50 uppercase mb-3">
                        Languages
                      </div>
                      <div className="flex gap-2">
                        {[
                          { code: 'en', flag: '🇬🇧' },
                          { code: 'kr', flag: '🇰🇷' },
                          { code: 'uz', flag: '🇺🇿' },
                        ].map((lang) => (
                          <button
                            key={lang.code}
                            onClick={() => {
                              setLocale(lang.code as 'en' | 'kr' | 'uz');
                              window.location.reload();
                            }}
                            className={`flex-1 flex items-center justify-center px-3 py-2 rounded border transition-all ${
                              locale === lang.code
                                ? 'border-accent bg-accent/10'
                                : 'border-white/15 hover:border-accent'
                            }`}
                          >
                            <span className="text-xl">{lang.flag}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
        </div>
      </motion.nav>
    </>
  );
}
