/** Single source of truth for SEO / structured-data facts (all already shown on the site). */

const FALLBACK_SITE_URL = 'https://khusanovdev.uz';

function resolveSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const url = raw && raw.length > 0 ? raw : FALLBACK_SITE_URL;
  return url.replace(/\/+$/, '');
}

export const SITE_URL = resolveSiteUrl();

export const SITE_NAME = 'Asadbek Khusanov';
export const SITE_TITLE = 'Asadbek Khusanov — Full Stack Developer in Seoul';
export const SITE_DESCRIPTION =
  'Portfolio of Asadbek Khusanov, a full-stack developer based in Seoul, South Korea, building fast, elegant web products with Next.js, NestJS and Python.';

export const THEME_COLOR = '#05070A';
export const ACCENT_COLOR = '#C6FF3D';

export const JOB_TITLE = 'Full Stack Developer';
export const LOCALITY = 'Seoul';
export const COUNTRY = 'South Korea';

export const SITE_KEYWORDS: readonly string[] = [
  'Asadbek Khusanov',
  'Full Stack Developer',
  'Web Developer',
  'Seoul',
  'South Korea',
  'Next.js',
  'NestJS',
  'TypeScript',
  'React',
  'Python',
];

export const PROFILE_LINKS: readonly string[] = [
  'https://github.com/asadbek0512',
  'https://www.linkedin.com/in/asadbek-khusanov',
  'https://t.me/Khusanov_Asadbek2000',
];

export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;

/** id of the <main> landmark; target of the skip link. */
export const MAIN_CONTENT_ID = 'main-content';
