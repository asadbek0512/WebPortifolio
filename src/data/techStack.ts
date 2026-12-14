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

/** Technologies that ship a PNG in /public/icons (name → file). */
export const TECH_ICON_FILES: Readonly<Record<string, string>> = {
  Python: 'python',
  Docker: 'docker',
  'Docker Compose': 'docker',
  MySQL: 'mysql',
  JWT: 'jwt',
  Linux: 'linux',
  PM2: 'pm2',
  NestJS: 'nestjs',
  NGINX: 'nginx',
  'Socket.IO': 'socketio',
  WebSocket: 'websocket',
  'REST API': 'restapi',
  'Next.js': 'nextjs',
  'Express.js': 'expressjs',
  VPS: 'vps',
  Ubuntu: 'ubuntu',
  Kali: 'kali',
  MongoDB: 'mongodb',
};

/** Dark-on-transparent icons that need inverting on a dark surface. */
export const INVERTED_ICONS: ReadonlySet<string> = new Set(['Next.js', 'Express.js']);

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
}

export const TECH_ENTRIES: readonly TechEntry[] = TECH_CATEGORIES.flatMap((category) =>
  TECH_STACK[category].map((name) => ({ key: `${category}:${name}`, name, category })),
);
