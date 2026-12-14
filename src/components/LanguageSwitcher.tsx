'use client';

import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { motion, AnimatePresence } from 'framer-motion';

const languages = [
  { code: 'en', name: 'English', flag: '🇬🇧' },
  { code: 'kr', name: '한국어', flag: '🇰🇷' },
  { code: 'uz', name: "O'zbek", flag: '🇺🇿' },
];

interface LanguageSwitcherProps {
  variant?: 'default' | 'small';
}

export default function LanguageSwitcher({ variant = 'default' }: LanguageSwitcherProps) {
  const { locale, setLocale, t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const isSmall = variant === 'small';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleLanguageChange = (langCode: string) => {
    setLocale(langCode as 'en' | 'kr' | 'uz');
    setIsOpen(false);
  };

  const currentLangData = languages.find(lang => lang.code === locale) || languages[0];

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Language Button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        className={`flex items-center gap-2 rounded-full glass border-white/10 text-ink/85 hover:border-accent/60 hover:text-accent transition-all duration-300 ${
          isSmall ? 'px-2.5 py-1.5' : 'px-3 py-2'
        }`}
        aria-label={`${t('languages.select')}: ${currentLangData.name}`}
      >
        <span className={isSmall ? 'text-lg' : 'text-xl'} aria-hidden="true">{currentLangData.flag}</span>
        <span className={`font-body font-semibold hidden sm:block ${isSmall ? 'text-xs' : 'text-sm'}`}>
          {currentLangData.name}
        </span>
        <svg
          className={`w-3 h-3 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''} ${isSmall ? '' : 'w-4 h-4'}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className={`absolute top-full right-0 mt-2 glass-strong !bg-[rgba(8,11,16,0.97)] rounded-2xl py-2 shadow-[0_8px_32px_rgba(0,0,0,0.6)] z-[9999] ${
              isSmall ? 'w-32' : 'w-40'
            }`}
            initial={{ opacity: 0, y: -8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.95 }}
            transition={{ duration: 0.15 }}
          >
            {languages.map((lang, index) => (
              <button
                key={lang.code}
                type="button"
                lang={lang.code === 'kr' ? 'ko' : lang.code}
                aria-pressed={locale === lang.code}
                onClick={() => handleLanguageChange(lang.code)}
                className={`w-full flex items-center gap-2 px-4 py-2.5 transition-colors hover:bg-white/[0.06] ${
                  isSmall ? 'text-xs' : 'text-sm'
                } ${
                  locale === lang.code ? 'text-accent' : 'text-ink'
                } ${index < languages.length - 1 ? 'border-b border-white/[0.06]' : ''}`}
              >
                <span className={isSmall ? 'text-base' : 'text-xl'} aria-hidden="true">{lang.flag}</span>
                <span className="font-body">{lang.name}</span>
                {locale === lang.code && (
                  <svg className={`text-accent ${isSmall ? 'w-3 h-3' : 'w-4 h-4'}`} fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                )}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
