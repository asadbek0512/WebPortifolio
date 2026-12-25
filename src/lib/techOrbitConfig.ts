import * as THREE from 'three';
import type { TechCategory } from '@/data/techStack';

/* ───────────────────────── palette ───────────────────────── */

export const COLOR_LIME = '#C6FF3D';
export const COLOR_TEAL = '#2DE0C4';
export const COLOR_BACKGROUND = '#05070A';

/* ───────────────────────── renderer ───────────────────────── */

export const DPR_RANGE: [number, number] = [1, 1.75];
export const DPR_DEGRADED = 1;
export const MSAA_SAMPLES = 4;
export const MAX_DELTA_S = 0.05;
export const MAX_ANISOTROPY = 8;

export const BLOOM_INTENSITY = 0.95;
/** Logos are capped below this luminance in the tile shader, so only the core, light lines and beams bloom. */
export const BLOOM_THRESHOLD = 0.92;
export const BLOOM_SMOOTHING = 0.2;
export const BLOOM_RADIUS = 0.78;

/* ───────────────────────── camera ───────────────────────── */

export const CAMERA_FOV = 30;
export const CAMERA_NEAR = 0.1;
export const CAMERA_FAR = 120;
export const CAMERA_DISTANCE = 21;
export const CAMERA_HEIGHT = 2.1;
export const CAMERA_LOOK_Y = -0.15;
export const CAMERA_PARALLAX_X = 1.5;
export const CAMERA_PARALLAX_Y = 0.8;
export const CAMERA_DAMP = 2.4;
export const DRAG_TILT_MAX = 1.6;
export const DRAG_TILT_PER_PX = 0.012;
export const DRAG_TILT_DAMP = 2.2;
/** Stage aspect the ring radii were designed for; narrower stages squeeze the rings horizontally. */
export const REFERENCE_ASPECT = 1.8;
export const MIN_ASPECT_SCALE = 0.62;
/** Keeps the widest ring clear of the stage edges (and of the social dock on xl screens). */
export const HORIZONTAL_FILL = 0.92;

/* ───────────────────────── tiles ───────────────────────── */

export const TILE_SIZE = 0.96;
export const TILE_DEPTH = 0.22;
export const TILE_CORNER_RADIUS = 0.12;
export const TILE_SEGMENTS = 4;
export const TILE_YAW_PER_UNIT = 0.022;
export const TILE_PITCH_PER_UNIT = 0.018;
export const TILE_ROLL_WOBBLE = 0.02;
export const TILE_WOBBLE_SPEED = 0.7;
export const REAR_SHRINK = 0.14;
export const DEPTH_NEAR = 15.5;
export const DEPTH_FAR = 26.5;
export const FOG_START = 17.5;
export const FOG_END = 28;
export const LOGO_GAIN = 0.84;
export const ACHROMATIC_RIM_SCALE = 0.55;
export const ACHROMATIC_SATURATION = 0.12;
export const RIM_MIN_LIGHTNESS = 0.52;
export const RIM_MAX_LIGHTNESS = 0.7;
export const RIM_MIN_SATURATION = 0.55;

/* ───────────────────────── rings ───────────────────────── */

export interface RingConfig {
  category: TechCategory;
  radiusX: number;
  radiusZ: number;
  tiltX: number;
  tiltZ: number;
  /** Turns per second (1 turn = one full lap of the ellipse). */
  speed: number;
  direction: 1 | -1;
  /** Drag spin multiplier, so inner rings react faster than outer ones. */
  dragGain: number;
  twoLanes: boolean;
  /** Ring scale and tilt while its filter is selected. */
  focusScale: number;
  focusTiltX: number;
  color: string;
  pulseSpeed: number;
  pulseSeed: number;
  /** Seconds before this ring's tiles start bursting out of the core. */
  appearDelay: number;
}

export const RING_CONFIGS: Record<TechCategory, RingConfig> = {
  frontend: {
    category: 'frontend',
    radiusX: 8.4,
    radiusZ: 5,
    tiltX: 0.72,
    tiltZ: -0.1,
    speed: 0.018,
    direction: 1,
    dragGain: 1,
    twoLanes: true,
    focusScale: 1,
    focusTiltX: 0.7,
    color: COLOR_LIME,
    pulseSpeed: 0.11,
    pulseSeed: 0,
    appearDelay: 0.3,
  },
  backend: {
    category: 'backend',
    radiusX: 5.9,
    radiusZ: 3.5,
    tiltX: 0.62,
    tiltZ: 0.16,
    speed: 0.026,
    direction: -1,
    dragGain: 1.25,
    twoLanes: true,
    focusScale: 1.22,
    focusTiltX: 0.78,
    color: COLOR_TEAL,
    pulseSpeed: 0.14,
    pulseSeed: 0.37,
    appearDelay: 0.15,
  },
  devops: {
    category: 'devops',
    radiusX: 3.5,
    radiusZ: 2.1,
    tiltX: 0.5,
    tiltZ: -0.2,
    speed: 0.04,
    direction: 1,
    dragGain: 1.6,
    twoLanes: false,
    focusScale: 1.8,
    focusTiltX: 0.95,
    color: COLOR_LIME,
    pulseSpeed: 0.18,
    pulseSeed: 0.71,
    appearDelay: 0,
  },
};

export const LANE_RADIAL = 0.1;
export const LANE_HEIGHT = 0.46;
export const ARC_TABLE_SIZE = 720;
export const ARC_INTEGRATION_STEPS = 2880;
export const RING_TUBE_RADIUS = 0.024;
export const RING_TUBE_SEGMENTS = 320;
export const RING_TUBE_SIDES = 6;
export const RING_BASE_ALPHA = 0.2;
export const RING_PULSE_COUNT = 2;
export const TILT_WOBBLE = 0.05;
export const TILT_WOBBLE_SPEED = 0.37;
export const YAW_WOBBLE = 0.1;
export const YAW_WOBBLE_SPEED = 0.11;

/* ───────────────────────── filter choreography ───────────────────────── */

export const FOCUS_TILT_Z = 0;
export const FOCUS_OFFSET_Z = 0.8;
export const FOCUS_OFFSET_Y = 0.3;
export const BACK_SCALE = 0.5;
export const BACK_OFFSET_Z = -6;
export const BACK_OFFSET_Y = 0.4;
export const BACK_TILT_X = 0.42;
export const BACK_DIM = 0.22;
export const TILE_SCALE_PER_RING_SCALE = 0.34;
export const FOCUS_DAMP = 4.4;
export const BACK_DAMP = 2.9;
export const RING_KICK_TURNS_S = 0.34;
export const RING_KICK_DECAY = 1.7;
export const FOCUS_SPEED_BOOST = 1.6;
export const FOCUS_CORE_BURST = 0.8;

/* ───────────────────────── motion and interaction ───────────────────────── */

export const MOTION_DAMP = 3.2;
export const HOVER_DAMP = 9;
export const PIN_DAMP = 7;
export const ACTIVE_DAMP = 6;
export const OTHER_DIM = 0.42;
export const HOVER_FORWARD = 1.35;
/** Camera distance a hovered or pinned tile is lifted to, nearer than any resting tile. */
export const HOVER_DEPTH = 14.4;
export const HOVER_GROW = 0.12;
export const PICK_PADDING = 1.12;
export const PICK_MIN_APPEAR = 0.7;
export const TAP_MAX_MOVE_PX = 6;
export const TAP_MAX_MS = 500;
export const DRAG_TURNS_PER_PX = 0.00035;
export const MAX_SPIN_TURNS_S = 0.7;
export const SPIN_SMOOTHING = 0.3;
export const INERTIA_DAMP = 2.1;

/* ───────────────────────── entrance ───────────────────────── */

export const APPEAR_DURATION_S = 1.15;
export const APPEAR_SPREAD_S = 0.7;
export const APPEAR_JITTER_S = 0.12;
export const APPEAR_OVERSHOOT = 1.35;
export const APPEAR_FLIP_RAD = 2.6;

/* ───────────────────────── core ───────────────────────── */

export const CORE_RADIUS = 1.12;
export const CORE_DETAIL = 2;
export const CORE_SPIN_Y = 0.12;
export const CORE_SPIN_X = 0.05;
export const CORE_BREATH = 0.025;
export const CORE_BREATH_SPEED = 1.3;
export const CORE_BURST_DECAY = 0.55;
export const HALO_SCALE = 8;
export const HALO_OPACITY = 0.14;
export const HALO_FLARE_SCALE = 3.4;
export const MONOGRAM_SCALE = 1.5;
export const MONOGRAM_OFFSET_Z = 0.12;
export const MONOGRAM_TEXT = 'AK';
export const MONOGRAM_TEXTURE_PX = 256;
export const MONOGRAM_FONT_PX = 124;
export const MONOGRAM_COLOR = '#F2F5F0';
export const MONOGRAM_GLOW = '#C6FF3D';

/* ───────────────────────── beam ───────────────────────── */

export const BEAM_RADIUS = 0.13;
export const BEAM_SIDES = 10;
export const BEAM_START_INSET = 0.92;
export const BEAM_FLOW_SPEED = 5.5;

/* ───────────────────────── particles ───────────────────────── */

export const PARTICLE_COUNT = 780;
export const PARTICLE_SPREAD_X = 21;
export const PARTICLE_SPREAD_Y = 10;
export const PARTICLE_DEPTH_MIN = -16;
export const PARTICLE_DEPTH_MAX = 9;
export const PARTICLE_SIZE_SCALE = 30;
export const PARTICLE_BOKEH_SHARE = 0.025;

/* ───────────────────────── atlas ───────────────────────── */

export const ATLAS_COLUMNS = 8;
export const ATLAS_CELL_PX = 192;
export const ATLAS_LOGO_RATIO = 0.66;
export const ATLAS_BADGE_FONT_PX = 34;
export const ATLAS_BADGE_PAD_PX = 14;
export const ATLAS_BADGE_RADIUS_PX = 12;
export const ATLAS_BADGE_TEXT = '#F2F5F0';
export const ATLAS_BADGE_FILL = 'rgba(5,7,10,0.86)';
export const ATLAS_MONOGRAM_FONT_PX = 74;
export const ATLAS_MONOGRAM_COLOR = '#C6FF3D';
export const ATLAS_MONOGRAM_DARK = '#0a0f16';

/* ───────────────────────── shared runtime state ───────────────────────── */

export type OrbitPanelSide = 'left' | 'right';

export interface HoverInfo {
  key: string;
  side: OrbitPanelSide;
}

/** Mutable state shared by the scene parts; read every frame, never through React. */
export interface OrbitShared {
  time: number;
  burst: number;
  activeAmount: number;
  activeColor: THREE.Color;
  tint: THREE.Color;
  activePosition: THREE.Vector3;
}
