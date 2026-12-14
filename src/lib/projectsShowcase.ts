import type { ProjectData } from '@/data/projects';

/** Phone showcase: scroll-driven "card deck" maths. A scene's offset is `sceneIndex - position`. */

export interface ProjectView extends ProjectData {
  shortDesc: string;
  fullDesc: string;
  liveLabel: string;
  category: string;
}

/** Scroll distance of one scene-to-scene step, in svh. */
export const CHAPTER_SVH = 112;
/** Scroll steps between the intro scene and the first project (the intro is a shorter beat). */
const INTRO_STEP = 0.7;
/** Extra scroll the finale rests on before the section releases the pin. */
const OUTRO_HOLD = 0.45;
/** Share of a step during which a scene sits still before it starts to leave / arrive. */
const DWELL = 0.18;

const OPACITY_FALLOFF = 1.9;
const LEAVE_Y_PERCENT = -16;
const LEAVE_Z_PX = -340;
const LEAVE_TILT_DEG = 24;
const LEAVE_SCALE_DROP = 0.07;
const LEAVE_BLUR_PX = 12;
const ARRIVE_Y_PERCENT = 52;
const ARRIVE_Z_PX = -240;
const ARRIVE_TILT_DEG = -20;
const ARRIVE_SCALE_DROP = 0.08;
const ARRIVE_BLUR_PX = 10;
const MIN_VISIBLE_OPACITY = 0.01;
/** Inner layers shift relative to their scene: the deeper the layer, the bigger the factor (px per step). */
export const GHOST_PARALLAX_PX = -140;
export const DEVICE_PARALLAX_PX = 56;
export const TEXT_PARALLAX_PX = -36;

export interface ShowcaseStops {
  /** Scroll progress through the track (0–1). */
  progress: number[];
  /** Scene position at each stop (0 = intro … sceneCount - 1 = finale). */
  position: number[];
}

/** Piecewise-linear map from track scroll progress to scene position. */
export function buildStops(sceneCount: number): ShowcaseStops {
  const units: number[] = [0];
  for (let scene = 1; scene < sceneCount; scene += 1) {
    units.push(units[scene - 1] + (scene === 1 ? INTRO_STEP : 1));
  }
  const total = units[units.length - 1] + OUTRO_HOLD;
  const progress = [...units.map((unit) => unit / total), 1];
  const position = [...units.map((_, scene) => scene), sceneCount - 1];
  return { progress, position };
}

/** Height of the scroll track (pinned stage included), in svh. */
export function trackHeightSvh(sceneCount: number): number {
  const steps = INTRO_STEP + (sceneCount - 2) + OUTRO_HOLD;
  return 100 + steps * CHAPTER_SVH;
}

export function progressForScene(sceneIndex: number, stops: ShowcaseStops): number {
  const index = stops.position.indexOf(sceneIndex);
  return index === -1 ? 0 : stops.progress[index];
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const smooth = (value: number): number => value * value * (3 - 2 * value);

export interface SceneDepth {
  transform: string;
  opacity: number;
  blurPx: number;
}

const IDENTITY_DEPTH: SceneDepth = {
  transform: 'translate3d(0%, 0%, 0px) rotateX(0deg) scale(1)',
  opacity: 1,
  blurPx: 0,
};

/** Pose of a scene `offset` steps from the camera (<0 already peeled away, >0 still to come). */
export function sceneDepth(offset: number): SceneDepth {
  const distance = Math.abs(offset);
  if (distance <= DWELL) return IDENTITY_DEPTH;
  const eased = smooth(clamp01((distance - DWELL) / (1 - DWELL)));
  const opacity = clamp01(1 - eased * OPACITY_FALLOFF);
  const leaving = offset < 0;
  const y = leaving ? LEAVE_Y_PERCENT * eased : ARRIVE_Y_PERCENT * eased;
  const z = leaving ? LEAVE_Z_PX * eased : ARRIVE_Z_PX * eased;
  const tilt = leaving ? LEAVE_TILT_DEG * eased : ARRIVE_TILT_DEG * eased;
  const scale = 1 - (leaving ? LEAVE_SCALE_DROP : ARRIVE_SCALE_DROP) * eased;
  const blurPx = (leaving ? LEAVE_BLUR_PX : ARRIVE_BLUR_PX) * eased;
  return {
    transform: `translate3d(0%, ${y.toFixed(2)}%, ${z.toFixed(1)}px) rotateX(${tilt.toFixed(2)}deg) scale(${scale.toFixed(4)})`,
    opacity: opacity < MIN_VISIBLE_OPACITY ? 0 : opacity,
    blurPx,
  };
}

/** 1 while a scene is in front, fading to 0 one step away (drives glows / chapter fills). */
export function closeness(offset: number): number {
  return clamp01(1 - Math.abs(offset));
}
