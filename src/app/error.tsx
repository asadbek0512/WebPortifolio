'use client';

import { useEffect } from 'react';
import StatusPage from '@/components/StatusPage';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <StatusPage code="500" titleKey="errors.error_title" textKey="errors.error_text" onRetry={reset} />;
}
