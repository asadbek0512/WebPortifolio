import * as THREE from 'three';
import { TECH_CATEGORIES, TECH_ENTRIES } from '@/data/techStack';
import type { TechCategory, TechEntry } from '@/data/techStack';
import {
  ACHROMATIC_RIM_SCALE,
  ACHROMATIC_SATURATION,
  APPEAR_JITTER_S,
  APPEAR_SPREAD_S,
  ARC_INTEGRATION_STEPS,
  ARC_TABLE_SIZE,
  RING_CONFIGS,
  RIM_MAX_LIGHTNESS,
  RIM_MIN_LIGHTNESS,
  RIM_MIN_SATURATION,
} from '@/lib/techOrbitConfig';

export interface TileSlot {
  entry: TechEntry;
  ringIndex: number;
  /** Position of the tile on its ring, 0..count-1. */
  slot: number;
  count: number;
  lane: -1 | 0 | 1;
  /** Seconds after the entrance starts before this tile leaves the core. */
  delay: number;
  /** Tint used for rim light, beam and core: the brand colour pushed into a readable range. */
  rim: THREE.Color;
}

/** Deterministic pseudo-random in [0, 1) so the entrance looks the same on every visit. */
function hashUnit(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

export function toRimColor(hex: string): THREE.Color {
  const color = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl, THREE.SRGBColorSpace);
  if (hsl.s < ACHROMATIC_SATURATION) return color.setHSL(0, 0, ACHROMATIC_RIM_SCALE, THREE.SRGBColorSpace);
  const lightness = THREE.MathUtils.clamp(hsl.l, RIM_MIN_LIGHTNESS, RIM_MAX_LIGHTNESS);
  return color.setHSL(hsl.h, Math.max(hsl.s, RIM_MIN_SATURATION), lightness, THREE.SRGBColorSpace);
}

function buildTiles(): readonly TileSlot[] {
  return TECH_CATEGORIES.flatMap((category, ringIndex) => {
    const entries = TECH_ENTRIES.filter((entry) => entry.category === category);
    const config = RING_CONFIGS[category];
    return entries.map((entry, slot): TileSlot => {
      const lane = config.twoLanes ? (slot % 2 === 0 ? -1 : 1) : 0;
      const jitter = hashUnit(ringIndex * 97 + slot) * APPEAR_JITTER_S;
      return {
        entry,
        ringIndex,
        slot,
        count: entries.length,
        lane,
        delay: config.appearDelay + (slot / entries.length) * APPEAR_SPREAD_S + jitter,
        rim: toRimColor(entry.brandColor),
      };
    });
  });
}

export const TILES: readonly TileSlot[] = buildTiles();

export const TILE_INDEX_BY_KEY: ReadonlyMap<string, number> = new Map(
  TILES.map((tile, index) => [tile.entry.key, index]),
);

export const RING_ORDER: readonly TechCategory[] = TECH_CATEGORIES;

/**
 * Angle (radians) of the point at a given fraction of the ellipse's arc length, sampled at
 * ARC_TABLE_SIZE steps, so equally spaced fractions are equally spaced on the curve.
 */
export function buildArcTable(radiusX: number, radiusZ: number): Float32Array {
  const table = new Float32Array(ARC_TABLE_SIZE + 1);
  const cumulative = new Float32Array(ARC_INTEGRATION_STEPS + 1);
  const step = (Math.PI * 2) / ARC_INTEGRATION_STEPS;
  for (let index = 1; index <= ARC_INTEGRATION_STEPS; index += 1) {
    const angle = (index - 0.5) * step;
    cumulative[index] =
      cumulative[index - 1] + Math.hypot(radiusX * Math.sin(angle), radiusZ * Math.cos(angle)) * step;
  }
  const total = cumulative[ARC_INTEGRATION_STEPS];
  let cursor = 0;
  for (let entry = 0; entry <= ARC_TABLE_SIZE; entry += 1) {
    const target = (entry / ARC_TABLE_SIZE) * total;
    while (cursor < ARC_INTEGRATION_STEPS - 1 && cumulative[cursor + 1] < target) cursor += 1;
    const span = cumulative[cursor + 1] - cumulative[cursor];
    const along = span > 0 ? (target - cumulative[cursor]) / span : 0;
    table[entry] = (cursor + along) * step;
  }
  return table;
}

/** `fraction` is any real number; it wraps to [0, 1). */
export function angleAtFraction(table: Float32Array, fraction: number): number {
  const wrapped = fraction - Math.floor(fraction);
  const scaled = wrapped * ARC_TABLE_SIZE;
  const lower = Math.floor(scaled);
  const blend = scaled - lower;
  return table[lower] + (table[lower + 1] - table[lower]) * blend;
}

/** Closed ellipse in the XZ plane, parametrised by arc length so light pulses move at a constant speed. */
export class OrbitEllipse extends THREE.Curve<THREE.Vector3> {
  constructor(
    private readonly radiusX: number,
    private readonly radiusZ: number,
  ) {
    super();
  }

  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const angle = t * Math.PI * 2;
    return target.set(Math.cos(angle) * this.radiusX, 0, Math.sin(angle) * this.radiusZ);
  }
}

export function easeOutCubic(value: number): number {
  const inverse = 1 - value;
  return 1 - inverse * inverse * inverse;
}

/** Ease-out with overshoot, `overshoot` ≈ 1.7 is the classic "back" curve. */
export function easeOutBack(value: number, overshoot: number): number {
  const shifted = value - 1;
  return 1 + (overshoot + 1) * shifted * shifted * shifted + overshoot * shifted * shifted;
}
