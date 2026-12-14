import type { Metadata } from 'next';
import StatusPage from '@/components/StatusPage';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return <StatusPage code="404" titleKey="errors.not_found_title" textKey="errors.not_found_text" />;
}
