export interface ExperienceEntry {
  id: string;
  company: string;
  roleKey: string;
  periodKey: string;
  locationKey: string;
  descKeyPrefix: string;
  descCount: number;
}

// real data from the original Experience section (copy lives in the locale files)
export const EXPERIENCE: readonly ExperienceEntry[] = [
  {
    id: 'novabuild',
    company: 'NovaBuild Tech',
    roleKey: 'experience.nova_role',
    periodKey: 'experience.nova_period',
    locationKey: 'experience.nova_location',
    descKeyPrefix: 'experience.nova_desc',
    descCount: 14,
  },
];

export interface EducationEntry {
  id: string;
  logoSrc: string;
  fallbackText: string;
  universityKey: string;
  universityKrKey: string;
  degreeKey: string;
  degreeKrKey: string;
  periodKey: string;
  descriptionKey: string;
}

export const EDUCATION: readonly EducationEntry[] = [
  {
    id: 'bucheon',
    logoSrc: '/bucheon-logo.webp',
    fallbackText: 'BU',
    universityKey: 'education.university',
    universityKrKey: 'education.university_kr',
    degreeKey: 'education.degree',
    degreeKrKey: 'education.degree_kr',
    periodKey: 'education.period',
    descriptionKey: 'education.description',
  },
];
