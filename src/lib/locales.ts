export type Locale = 'en' | 'kr' | 'uz';

export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALES: readonly Locale[] = ['en', 'kr', 'uz'];

/** BCP-47 tag used for <html lang> (the site's "kr" key is Korean = "ko"). */
export const HTML_LANG: Readonly<Record<Locale, string>> = {
  en: 'en',
  kr: 'ko',
  uz: 'uz',
};

export function isLocale(value: string | null): value is Locale {
  return value !== null && (LOCALES as readonly string[]).includes(value);
}
