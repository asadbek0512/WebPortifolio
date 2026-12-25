export type ContactLinkId = 'email' | 'github' | 'linkedin' | 'telegram' | 'instagram';

export interface ContactLink {
  id: ContactLinkId;
  /** i18n key of the plain network name (e.g. "Telegram"). */
  labelKey: string;
  /** i18n key of the accessible name (e.g. "Telegram profile"). */
  ariaKey: string;
  href: string;
  display: string;
  external: boolean;
  /** Brand colour for icons / glow (GitHub is white so it reads on dark glass). */
  brandColor: string;
  /** CSS background for solid brand tiles (Instagram uses its gradient). */
  brandBackground: string;
}

export const CONTACT_EMAIL = 'khusanovasadbek777@gmail.com';

/**
 * TODO(owner): put the Instagram profile URL here, e.g. 'https://www.instagram.com/<handle>'.
 * While this is an empty string the Instagram button is hidden everywhere (Hero, dock, Contact,
 * Footer, mobile menu). Setting this single constant makes it appear in all of them.
 */
export const INSTAGRAM_URL = 'https://www.instagram.com/khusanov_asadbek2000';

const INSTAGRAM_BRAND = '#E4405F';
const INSTAGRAM_GRADIENT = 'linear-gradient(45deg, #F9CE34 0%, #EE2A7B 55%, #6228D7 100%)';

function instagramHandle(url: string): string {
  const segment = url.replace(/\/+$/, '').split('/').pop() ?? '';
  return segment ? `@${segment.replace(/^@/, '')}` : url;
}

const INSTAGRAM_LINKS: readonly ContactLink[] = INSTAGRAM_URL
  ? [
      {
        id: 'instagram',
        labelKey: 'contact.instagram',
        ariaKey: 'social.instagram_aria',
        href: INSTAGRAM_URL,
        display: instagramHandle(INSTAGRAM_URL),
        external: true,
        brandColor: INSTAGRAM_BRAND,
        brandBackground: INSTAGRAM_GRADIENT,
      },
    ]
  : [];

// links carried over from the original Contact / Footer sections
export const CONTACT_LINKS: readonly ContactLink[] = [
  {
    id: 'email',
    labelKey: 'contact.email',
    ariaKey: 'social.email_aria',
    href: `mailto:${CONTACT_EMAIL}`,
    display: CONTACT_EMAIL,
    external: false,
    brandColor: '#C6FF3D',
    brandBackground: '#C6FF3D',
  },
  {
    id: 'telegram',
    labelKey: 'contact.telegram',
    ariaKey: 'social.telegram_aria',
    href: 'https://t.me/Khusanov_Asadbek2000',
    display: '@Khusanov_Asadbek2000',
    external: true,
    brandColor: '#26A5E4',
    brandBackground: '#26A5E4',
  },
  ...INSTAGRAM_LINKS,
  {
    id: 'linkedin',
    labelKey: 'contact.linkedin',
    ariaKey: 'social.linkedin_aria',
    href: 'https://www.linkedin.com/in/asadbek-khusanov',
    display: 'linkedin.com/in/asadbek-khusanov',
    external: true,
    brandColor: '#4C9BE8',
    brandBackground: '#0A66C2',
  },
  {
    id: 'github',
    labelKey: 'contact.github',
    ariaKey: 'social.github_aria',
    href: 'https://github.com/asadbek0512',
    display: 'github.com/asadbek0512',
    external: true,
    brandColor: '#F2F5F0',
    brandBackground: '#24292F',
  },
];

/** Social profiles only (no email), in display order: Telegram, Instagram, LinkedIn, GitHub. */
export const SOCIAL_LINKS: readonly ContactLink[] = CONTACT_LINKS.filter((link) => link.id !== 'email');
