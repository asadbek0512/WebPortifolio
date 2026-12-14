'use client';

import { LanguageProvider } from '@/contexts/LanguageContext';
import type { Translations } from '@/contexts/LanguageContext';
import PerfRuntime from '@/components/PerfRuntime';

interface ProvidersProps {
  children: React.ReactNode;
  initialTranslations: Translations;
}

export default function Providers({ children, initialTranslations }: ProvidersProps) {
  return (
    <LanguageProvider initialTranslations={initialTranslations}>
      <PerfRuntime />
      {children}
    </LanguageProvider>
  );
}
