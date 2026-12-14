/** Share of every project-to-project gap during which the camera rests on a card. */
const DWELL_FRACTION = 0.26;
const SMOOTHER_A = 6;
const SMOOTHER_B = 15;
const SMOOTHER_C = 10;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smootherStep(value: number): number {
  return value * value * value * (value * (value * SMOOTHER_A - SMOOTHER_B) + SMOOTHER_C);
}

/**
 * Maps raw section scroll progress [0, 1] to a "project position" in
 * [0, count - 1]. The curve dwells on every card and eases between them.
 */
export function shapeProgress(progress: number, count: number): number {
  if (count <= 1) return 0;
  const gaps = count - 1;
  const raw = clamp01(progress) * gaps;
  const segment = Math.min(Math.floor(raw), gaps - 1);
  const local = raw - segment;
  const eased = smootherStep(clamp01((local - DWELL_FRACTION) / (1 - 2 * DWELL_FRACTION)));
  return Math.min(segment + eased, gaps);
}

/** Index of the project currently in focus for a raw progress value. */
export function activeProjectIndex(progress: number, count: number): number {
  return Math.min(count - 1, Math.max(0, Math.round(shapeProgress(progress, count))));
}

/** Raw progress at which project `index` sits exactly in its dwell. */
export function progressForProject(index: number, count: number): number {
  return count <= 1 ? 0 : clamp01(index / (count - 1));
}
