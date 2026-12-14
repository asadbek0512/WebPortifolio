export type ContactLinkId = 'email' | 'github' | 'linkedin' | 'telegram';

export interface ContactLink {
  id: ContactLinkId;
  labelKey: string;
  href: string;
  display: string;
  external: boolean;
}

export const CONTACT_EMAIL = 'khusanovasadbek777@gmail.com';

// links carried over from the original Contact / Footer sections
export const CONTACT_LINKS: readonly ContactLink[] = [
  {
    id: 'email',
    labelKey: 'contact.email',
    href: `mailto:${CONTACT_EMAIL}`,
    display: CONTACT_EMAIL,
    external: false,
  },
  {
    id: 'telegram',
    labelKey: 'contact.telegram',
    href: 'https://t.me/Khusanov_Asadbek2000',
    display: '@Khusanov_Asadbek2000',
    external: true,
  },
  {
    id: 'github',
    labelKey: 'contact.github',
    href: 'https://github.com/asadbek0512',
    display: 'github.com/asadbek0512',
    external: true,
  },
  {
    id: 'linkedin',
    labelKey: 'contact.linkedin',
    href: 'https://www.linkedin.com/in/asadbek-khusanov',
    display: 'linkedin.com/in/asadbek-khusanov',
    external: true,
  },
];
