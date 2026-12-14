export type TechCategory = 'frontend' | 'backend' | 'devops';

export const TECH_CATEGORIES: readonly TechCategory[] = ['frontend', 'backend', 'devops'];

export const TECH_STACK: Record<TechCategory, readonly string[]> = {
  frontend: [
    'TypeScript', 'JavaScript', 'React', 'Next.js', 'React Native',
    'Redux', 'Redux Toolkit', 'Context API', 'Apollo Client', 'React Query',
    'jQuery', 'Axios', 'Socket.IO', 'SweetAlert',
    'Swiper', 'Anime.js', 'Three.js', 'MUI',
    'HTML5', 'CSS3', 'Sass', 'EJS',
  ],
  backend: [
    'Node.js', 'TypeScript', 'PHP', 'NestJS', 'Express.js', 'Python', 'GraphQL',
    'MongoDB', 'Mongoose', 'MySQL', 'REST API', 'JWT', 'Bcrypt', 'Sessions',
    'Multer', 'WebSocket', 'Socket.IO', 'Cookies', 'CORS',
  ],
  devops: [
    'Linux', 'Ubuntu', 'Kali', 'VPS', 'Docker', 'Docker Compose', 'NGINX', 'PM2', 'CI/CD',
  ],
};

export type TechPlate = 'dark' | 'light';

export interface TechBrand {
  /** Slug of the local SVG: `/icons/tech/<icon>.svg`. */
  icon: string;
  /** Official brand colour (used for hover glow). */
  brandColor: string;
  /** `light` = logo is too dark for the glass surface, render it on a light tile. */
  plate?: TechPlate;
}

const TECH_ICON_DIR = '/icons/tech';

/** Brand logo + colour for every technology (name → brand). Logos are static files in /public. */
export const TECH_BRANDS: Readonly<Record<string, TechBrand>> = {
  TypeScript: { icon: 'typescript', brandColor: '#3178C6' },
  JavaScript: { icon: 'javascript', brandColor: '#F7DF1E' },
  React: { icon: 'react', brandColor: '#61DAFB' },
  'Next.js': { icon: 'nextjs', brandColor: '#FFFFFF' },
  'React Native': { icon: 'react', brandColor: '#61DAFB' },
  Redux: { icon: 'redux', brandColor: '#764ABC' },
  'Redux Toolkit': { icon: 'redux', brandColor: '#764ABC' },
  'Context API': { icon: 'react', brandColor: '#61DAFB' },
  'Apollo Client': { icon: 'apollo', brandColor: '#FFFFFF' },
  'React Query': { icon: 'reactquery', brandColor: '#FF4154' },
  jQuery: { icon: 'jquery', brandColor: '#0769AD' },
  Axios: { icon: 'axios', brandColor: '#7A5AF8' },
  'Socket.IO': { icon: 'socketio', brandColor: '#FFFFFF' },
  SweetAlert: { icon: 'sweetalert', brandColor: '#F8BB86' },
  Swiper: { icon: 'swiper', brandColor: '#6332F6' },
  'Anime.js': { icon: 'animejs', brandColor: '#FFFFFF' },
  'Three.js': { icon: 'threejs', brandColor: '#FFFFFF' },
  MUI: { icon: 'mui', brandColor: '#007FFF' },
  HTML5: { icon: 'html5', brandColor: '#E34F26' },
  CSS3: { icon: 'css3', brandColor: '#1572B6' },
  Sass: { icon: 'sass', brandColor: '#CC6699' },
  EJS: { icon: 'ejs', brandColor: '#B4CA65' },
  'Node.js': { icon: 'nodejs', brandColor: '#5FA04E' },
  PHP: { icon: 'php', brandColor: '#777BB4' },
  NestJS: { icon: 'nestjs', brandColor: '#E0234E' },
  'Express.js': { icon: 'expressjs', brandColor: '#FFFFFF' },
  Python: { icon: 'python', brandColor: '#3776AB' },
  GraphQL: { icon: 'graphql', brandColor: '#E10098' },
  MongoDB: { icon: 'mongodb', brandColor: '#47A248' },
  Mongoose: { icon: 'mongoose', brandColor: '#880000', plate: 'light' },
  MySQL: { icon: 'mysql', brandColor: '#4479A1', plate: 'light' },
  'REST API': { icon: 'restapi', brandColor: '#38BDF8' },
  JWT: { icon: 'jwt', brandColor: '#FFFFFF' },
  Bcrypt: { icon: 'bcrypt', brandColor: '#22D3EE' },
  Sessions: { icon: 'sessions', brandColor: '#A78BFA' },
  Multer: { icon: 'multer', brandColor: '#FB923C' },
  WebSocket: { icon: 'websocket', brandColor: '#C6FF3D' },
  Cookies: { icon: 'cookies', brandColor: '#D69E5E' },
  CORS: { icon: 'cors', brandColor: '#34D399' },
  Linux: { icon: 'linux', brandColor: '#FCC624' },
  Ubuntu: { icon: 'ubuntu', brandColor: '#E95420' },
  Kali: { icon: 'kalilinux', brandColor: '#557C94' },
  VPS: { icon: 'vps', brandColor: '#3B82F6' },
  Docker: { icon: 'docker', brandColor: '#2496ED' },
  'Docker Compose': { icon: 'docker', brandColor: '#2496ED' },
  NGINX: { icon: 'nginx', brandColor: '#009639' },
  PM2: { icon: 'pm2', brandColor: '#9D1FE0' },
  'CI/CD': { icon: 'githubactions', brandColor: '#2088FF' },
};

export function getTechIconSrc(name: string): string {
  return `${TECH_ICON_DIR}/${TECH_BRANDS[name].icon}.svg`;
}

const TECH_MONOGRAMS: Readonly<Record<string, string>> = {
  TypeScript: 'TS',
  JavaScript: 'JS',
  React: 'Re',
  'Next.js': 'Nx',
  'React Native': 'RN',
  Redux: 'Rx',
  'Redux Toolkit': 'RTK',
  'Context API': 'Cx',
  'Apollo Client': 'Ap',
  'React Query': 'RQ',
  jQuery: 'jQ',
  Axios: 'Ax',
  'Socket.IO': 'IO',
  SweetAlert: 'SA',
  Swiper: 'Sw',
  'Anime.js': 'An',
  'Three.js': '3D',
  MUI: 'MUI',
  HTML5: 'H5',
  CSS3: 'C3',
  Sass: 'Ss',
  EJS: 'EJS',
  'Node.js': 'No',
  PHP: 'PHP',
  NestJS: 'Ns',
  'Express.js': 'Ex',
  Python: 'Py',
  GraphQL: 'GQL',
  MongoDB: 'Mo',
  Mongoose: 'Mg',
  MySQL: 'SQL',
  'REST API': 'API',
  JWT: 'JWT',
  Bcrypt: 'Bc',
  Sessions: 'Se',
  Multer: 'Mu',
  WebSocket: 'WS',
  Cookies: 'Ck',
  CORS: 'CORS',
  Linux: 'Lx',
  Ubuntu: 'Ub',
  Kali: 'Ka',
  VPS: 'VPS',
  Docker: 'Dk',
  'Docker Compose': 'DC',
  NGINX: 'Nx',
  PM2: 'PM2',
  'CI/CD': 'CI',
};

const MONOGRAM_FALLBACK_LENGTH = 2;

export function getMonogram(name: string): string {
  return TECH_MONOGRAMS[name] ?? name.slice(0, MONOGRAM_FALLBACK_LENGTH);
}

export interface TechEntry {
  /** Unique across categories, e.g. `frontend:React`. */
  key: string;
  name: string;
  category: TechCategory;
  /** `/icons/tech/<slug>.svg` */
  icon: string;
  brandColor: string;
  plate: TechPlate;
}

export function makeEntry(category: TechCategory, name: string): TechEntry {
  const brand = TECH_BRANDS[name];
  return {
    key: `${category}:${name}`,
    name,
    category,
    icon: getTechIconSrc(name),
    brandColor: brand.brandColor,
    plate: brand.plate ?? 'dark',
  };
}

export const TECH_ENTRIES: readonly TechEntry[] = TECH_CATEGORIES.flatMap((category) =>
  TECH_STACK[category].map((name) => makeEntry(category, name)),
);

export interface TechSphereEntry {
  /** Unique technology name (a tech used in two categories appears once). */
  name: string;
  categories: readonly TechCategory[];
  /** `/icons/tech/<slug>.svg` */
  icon: string;
  brandColor: string;
  plate: TechPlate;
}

/** Deduplicated list for the phone icon sphere; keeps every category a tech belongs to. */
export const TECH_SPHERE_ENTRIES: readonly TechSphereEntry[] = (() => {
  const byName = new Map<string, { entry: TechEntry; categories: TechCategory[] }>();
  TECH_ENTRIES.forEach((entry) => {
    const existing = byName.get(entry.name);
    if (existing) existing.categories.push(entry.category);
    else byName.set(entry.name, { entry, categories: [entry.category] });
  });
  return Array.from(byName.values()).map(({ entry, categories }) => ({
    name: entry.name,
    categories,
    icon: entry.icon,
    brandColor: entry.brandColor,
    plate: entry.plate,
  }));
})();
