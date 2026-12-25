import { PROJECTS } from '@/data/projects';

const NON_ALPHANUMERIC = /[^a-z0-9]/g;

/** "Next.js" / "next js" / "NEXT.JS" compare equal; nothing fuzzier, so "React" never matches "React Native". */
function normalise(name: string): string {
  return name.toLowerCase().replace(NON_ALPHANUMERIC, '');
}

const PROJECT_TITLES_BY_TECH: ReadonlyMap<string, readonly string[]> = (() => {
  const byTech = new Map<string, string[]>();
  PROJECTS.forEach((project) => {
    project.technologies.forEach((technology) => {
      const key = normalise(technology);
      const titles = byTech.get(key) ?? [];
      if (!titles.includes(project.title)) titles.push(project.title);
      byTech.set(key, titles);
    });
  });
  return byTech;
})();

/** Titles of the owner's projects whose own technology list names this technology. */
export function getProjectTitlesUsing(techName: string): readonly string[] {
  return PROJECT_TITLES_BY_TECH.get(normalise(techName)) ?? [];
}
