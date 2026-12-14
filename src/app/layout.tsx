import type { Metadata } from 'next';
import { Cormorant_Garamond, Space_Mono, Anton, Inter_Tight, Instrument_Serif } from 'next/font/google';
import Providers from '@/components/Providers';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-cormorant',
  display: 'swap',
});

const spaceMono = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-space-mono',
  display: 'swap',
});

const anton = Anton({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-anton',
  display: 'swap',
});

const interTight = Inter_Tight({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Khusanov',
  description: 'Professional portfolio of Khusanov Asadbek, a Full Stack Developer based in Seoul, Korea. Specializing in modern web and mobile applications.',
  keywords: ['Full Stack Developer', 'Web Developer', 'Seoul', 'Korea', 'React', 'Next.js', 'TypeScript'],
  authors: [{ name: 'Khusanov Asadbek' }],
  openGraph: {
    title: 'Khusanov',
    description: 'Professional portfolio of Khusanov Asadbek, a Full Stack Developer based in Seoul, Korea.',
    type: 'website',
  },
  icons: {
    icon: '/favicon.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${cormorant.variable} ${spaceMono.variable} ${anton.variable} ${interTight.variable} ${instrumentSerif.variable}`}>
      <body className="font-sans bg-bg text-ink antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
