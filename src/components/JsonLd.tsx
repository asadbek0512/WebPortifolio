import {
  COUNTRY,
  JOB_TITLE,
  LOCALITY,
  PROFILE_LINKS,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from '@/lib/siteConfig';

const personSchema = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: SITE_NAME,
  url: SITE_URL,
  jobTitle: JOB_TITLE,
  description: SITE_DESCRIPTION,
  address: {
    '@type': 'PostalAddress',
    addressLocality: LOCALITY,
    addressCountry: COUNTRY,
  },
  sameAs: PROFILE_LINKS,
};

/** Person structured data. The payload is static and built from siteConfig only. */
export default function JsonLd() {
  // "<" is escaped so the payload can never close the script tag
  const json = JSON.stringify(personSchema).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
