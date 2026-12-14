import type { Metadata, Viewport } from 'next';
import { Space_Mono, Inter_Tight, Instrument_Serif } from 'next/font/google';
import Providers from '@/components/Providers';
import SkipLink from '@/components/SkipLink';
import { PERF_BOOT_SCRIPT } from '@/lib/perfBootScript';
import JsonLd from '@/components/JsonLd';
import enTranslations from '../../public/locales/en/common.json';
import type { Translations } from '@/contexts/LanguageContext';
import {
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_NAME,
  SITE_TITLE,
  SITE_URL,
  THEME_COLOR,
} from '@/lib/siteConfig';
import './globals.css';

// only the weights/styles the UI actually uses
const spaceMono = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-space-mono',
  display: 'swap',
  // mono is only used for small labels below the fold: don't compete with the hero fonts for bandwidth
  preload: false,
});

const interTight = Inter_Tight({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['italic'],
  variable: '--font-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [...SITE_KEYWORDS],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  applicationName: SITE_NAME,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: 'en_US',
    alternateLocale: ['ko_KR', 'uz_UZ'],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: { index: true, follow: true },
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
  },
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  // lets env(safe-area-inset-*) work on notched phones
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${spaceMono.variable} ${interTight.variable} ${instrumentSerif.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* picks the adaptive-quality CSS tier before first paint (see lib/perfTier.ts) */}
        <script dangerouslySetInnerHTML={{ __html: PERF_BOOT_SCRIPT }} />
      </head>
      <body className="font-sans bg-bg text-ink antialiased">
        <JsonLd />
        <Providers initialTranslations={enTranslations as Translations}>
          <SkipLink />
          {children}
        </Providers>
      </body>
    </html>
  );
}
