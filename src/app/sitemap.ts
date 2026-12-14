import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/siteConfig';

const HOME_PRIORITY = 1;

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: HOME_PRIORITY,
    },
  ];
}
