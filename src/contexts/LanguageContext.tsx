'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { DEFAULT_LOCALE, HTML_LANG, isLocale } from '@/lib/locales';
import type { Locale } from '@/lib/locales';

export type { Locale };

export interface Translations {
  [key: string]: string | Translations;
}

interface LanguageContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string) => string;
  translations: Translations;
}

const LOCALE_STORAGE_KEY = 'locale';

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

async function fetchTranslations(locale: Locale): Promise<Translations | null> {
  try {
    const response = await fetch(`/locales/${locale}/common.json`);
    if (!response.ok) return null;
    return (await response.json()) as Translations;
  } catch (error) {
    console.error('Failed to load translations:', error);
    return null;
  }
}

interface LanguageProviderProps {
  children: ReactNode;
  /** Default-locale (English) strings, rendered on the server so the HTML has real content. */
  initialTranslations: Translations;
}

export function LanguageProvider({ children, initialTranslations }: LanguageProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);
  const [translations, setTranslations] = useState<Translations>(initialTranslations);

  // pick up the saved locale after hydration (keeps server and first client render identical)
  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<void> => {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem(LOCALE_STORAGE_KEY);
      } catch {
        saved = null;
      }
      if (!isLocale(saved) || saved === DEFAULT_LOCALE) return;
      const data = await fetchTranslations(saved);
      if (cancelled || !data) return;
      setLocaleState(saved);
      setTranslations(data);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  // keep <html lang> in sync with the active locale
  useEffect(() => {
    document.documentElement.lang = HTML_LANG[locale];
  }, [locale]);

  const setLocale = useCallback((newLocale: Locale): void => {
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, newLocale);
    } catch {
      // storage unavailable — the reload below still applies the choice for this session only
    }
    setLocaleState(newLocale);
    document.documentElement.lang = HTML_LANG[newLocale];
    // scenes bake translated labels into WebGL textures, so a clean reload keeps everything consistent
    window.location.reload();
  }, []);

  const t = useCallback(
    (key: string): string => {
      let value: string | Translations = translations;
      for (const part of key.split('.')) {
        if (typeof value === 'object' && part in value) {
          value = value[part];
        } else {
          return key;
        }
      }
      return typeof value === 'string' ? value : key;
    },
    [translations],
  );

  const contextValue = useMemo(
    () => ({ locale, setLocale, t, translations }),
    [locale, setLocale, t, translations],
  );

  return <LanguageContext.Provider value={contextValue}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
