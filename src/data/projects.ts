export type ProjectImageFit = 'cover' | 'contain';
/** Mockup frame used by the phone showcase. */
export type ProjectDevice = 'browser' | 'phone';

export interface ProjectData {
  id: string;
  title: string;
  /** Live site (or bot) URL. */
  url: string;
  /** Repository URL — rendered only when present. */
  sourceUrl?: string;
  /** Translation key for the primary call-to-action label. */
  liveLabelKey: string;
  imageFit: ProjectImageFit;
  device: ProjectDevice;
  /** Per-project glow colour for the phone showcase (lime stays the UI accent). */
  accent: string;
  technologies: readonly string[];
  images: readonly string[];
  /** Dark gradient pair used when the screenshot is missing or still loading. */
  tint: readonly [string, string];
}

export const PROJECTS: readonly ProjectData[] = [
  {
    id: 'zinfurn',
    title: 'Zinfurn',
    url: 'https://zinfurn.uz/',
    liveLabelKey: 'projects.view_live',
    imageFit: 'cover',
    device: 'browser',
    accent: '#FF8A5C',
    technologies: ['Next.js', 'Node.js', 'MongoDB', 'AI Chat', 'SEO'],
    images: ['/projects/zinfurn-1.webp', '/projects/zinfurn-2.webp', '/projects/zinfurn-3.webp'],
    tint: ['#1c2a12', '#0a1017'],
  },
  {
    id: 'zuhorbooks',
    title: 'ZuhorBooks',
    url: 'http://zuhorbooks.uz/',
    liveLabelKey: 'projects.view_live',
    imageFit: 'cover',
    device: 'browser',
    accent: '#2DE0C4',
    technologies: ['React', 'TypeScript', 'REST API', 'Responsive'],
    images: ['/projects/zuhorbooks-1.webp', '/projects/zuhorbooks-2.webp', '/projects/zuhorbooks-3.webp'],
    tint: ['#0f2a2a', '#0a1017'],
  },
  {
    id: 'lifeos',
    title: 'LifeOS',
    url: 'https://t.me/lifeos_uz_bot',
    liveLabelKey: 'projects.open_bot',
    imageFit: 'contain',
    device: 'phone',
    accent: '#4DA3FF',
    technologies: ['Next.js', 'NestJS', 'Python', 'Telegram', 'MongoDB'],
    images: ['/projects/lifeos-1.webp', '/projects/lifeos-2.webp', '/projects/lifeos-4.webp'],
    tint: ['#1a2410', '#0b1118'],
  },
  {
    id: 'royalempire',
    title: 'Royal Empire Studio',
    url: 'https://royalempire.uz/',
    liveLabelKey: 'projects.view_live',
    imageFit: 'cover',
    device: 'browser',
    accent: '#F2C14E',
    technologies: ['Next.js', 'TypeScript', 'GSAP', 'Three.js', 'i18next'],
    images: ['/projects/royalempire-1.webp', '/projects/royalempire-2.webp', '/projects/royalempire-3.webp'],
    tint: ['#241a10', '#0a1017'],
  },
];
