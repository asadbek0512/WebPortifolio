import * as THREE from 'three';
import { TECH_ENTRIES, getMonogram } from '@/data/techStack';
import type { TechEntry } from '@/data/techStack';
import {
  ATLAS_BADGE_FILL,
  ATLAS_BADGE_FONT_PX,
  ATLAS_BADGE_PAD_PX,
  ATLAS_BADGE_RADIUS_PX,
  ATLAS_BADGE_TEXT,
  ATLAS_CELL_PX,
  ATLAS_COLUMNS,
  ATLAS_LOGO_RATIO,
  ATLAS_MONOGRAM_COLOR,
  ATLAS_MONOGRAM_DARK,
  ATLAS_MONOGRAM_FONT_PX,
  MONOGRAM_COLOR,
  MONOGRAM_FONT_PX,
  MONOGRAM_GLOW,
  MONOGRAM_TEXT,
  MONOGRAM_TEXTURE_PX,
} from '@/lib/techOrbitConfig';

const BADGE_SIDE_PAD_RATIO = 1.6;
const BADGE_HEIGHT_PAD_RATIO = 0.7;
const BADGE_STROKE_PX = 2;
const BADGE_TEXT_NUDGE_PX = 1;
const MONOGRAM_GLOW_RATIO = 0.22;
const MONOGRAM_NUDGE_RATIO = 0.04;

export interface OrbitAtlas {
  texture: THREE.CanvasTexture;
  /** Atlas cell size in UV units. */
  cellSize: THREE.Vector2;
  /** Lower-left UV corner of each technology's cell, by technology name. */
  cellByName: ReadonlyMap<string, THREE.Vector2>;
}

const UNIQUE_ENTRIES: readonly TechEntry[] = (() => {
  const seen = new Set<string>();
  return TECH_ENTRIES.filter((entry) => {
    if (seen.has(entry.name)) return false;
    seen.add(entry.name);
    return true;
  });
})();

/** Names that reuse another technology's logo (React Native, Redux Toolkit…) get a small caption badge. */
const BADGED_NAMES: ReadonlySet<string> = (() => {
  const firstByIcon = new Map<string, string>();
  const badged = new Set<string>();
  UNIQUE_ENTRIES.forEach((entry) => {
    const first = firstByIcon.get(entry.icon);
    if (first === undefined) firstByIcon.set(entry.icon, entry.name);
    else badged.add(entry.name);
  });
  return badged;
})();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function roundedRectPath(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

function drawBadge(context: CanvasRenderingContext2D, entry: TechEntry, cellX: number, cellY: number): void {
  const label = getMonogram(entry.name);
  context.font = `700 ${ATLAS_BADGE_FONT_PX}px ui-sans-serif, system-ui, sans-serif`;
  const textWidth = context.measureText(label).width;
  const width = textWidth + ATLAS_BADGE_PAD_PX * BADGE_SIDE_PAD_RATIO;
  const height = ATLAS_BADGE_FONT_PX + ATLAS_BADGE_PAD_PX * BADGE_HEIGHT_PAD_RATIO;
  const x = cellX + ATLAS_CELL_PX - ATLAS_BADGE_PAD_PX * BADGE_SIDE_PAD_RATIO - width;
  const y = cellY + ATLAS_CELL_PX - ATLAS_BADGE_PAD_PX * BADGE_SIDE_PAD_RATIO - height;
  roundedRectPath(context, x, y, width, height, ATLAS_BADGE_RADIUS_PX);
  context.fillStyle = ATLAS_BADGE_FILL;
  context.fill();
  context.lineWidth = BADGE_STROKE_PX;
  context.strokeStyle = entry.brandColor;
  context.stroke();
  context.fillStyle = ATLAS_BADGE_TEXT;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, x + width / 2, y + height / 2 + BADGE_TEXT_NUDGE_PX);
}

/**
 * One canvas holds every logo on a transparent cell: the tile shader draws the plate and the rim itself, so
 * logos stay crisp and the atlas stays a single texture and a single draw call.
 */
export async function buildOrbitAtlas(): Promise<OrbitAtlas> {
  const images = await Promise.all(UNIQUE_ENTRIES.map((entry) => loadImage(entry.icon)));
  const rows = Math.ceil(UNIQUE_ENTRIES.length / ATLAS_COLUMNS);
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLUMNS * ATLAS_CELL_PX;
  canvas.height = rows * ATLAS_CELL_PX;
  const context = canvas.getContext('2d');
  const cellByName = new Map<string, THREE.Vector2>();
  const logoSize = ATLAS_CELL_PX * ATLAS_LOGO_RATIO;

  UNIQUE_ENTRIES.forEach((entry, index) => {
    const column = index % ATLAS_COLUMNS;
    const row = Math.floor(index / ATLAS_COLUMNS);
    cellByName.set(entry.name, new THREE.Vector2(column / ATLAS_COLUMNS, 1 - (row + 1) / rows));
    if (!context) return;
    const cellX = column * ATLAS_CELL_PX;
    const cellY = row * ATLAS_CELL_PX;
    const image = images[index];
    if (image) {
      const naturalWidth = image.naturalWidth || logoSize;
      const naturalHeight = image.naturalHeight || logoSize;
      const fit = Math.min(logoSize / naturalWidth, logoSize / naturalHeight);
      const width = naturalWidth * fit;
      const height = naturalHeight * fit;
      context.drawImage(
        image,
        cellX + (ATLAS_CELL_PX - width) / 2,
        cellY + (ATLAS_CELL_PX - height) / 2,
        width,
        height,
      );
    } else {
      context.font = `700 ${ATLAS_MONOGRAM_FONT_PX}px ui-sans-serif, system-ui, sans-serif`;
      context.fillStyle = entry.plate === 'light' ? ATLAS_MONOGRAM_DARK : ATLAS_MONOGRAM_COLOR;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(getMonogram(entry.name), cellX + ATLAS_CELL_PX / 2, cellY + ATLAS_CELL_PX / 2);
    }
    if (BADGED_NAMES.has(entry.name)) drawBadge(context, entry, cellX, cellY);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // premultiplied, so transparent texels never darken the edge of a logo drawn on the light plate
  texture.premultiplyAlpha = true;
  return {
    texture,
    cellSize: new THREE.Vector2(1 / ATLAS_COLUMNS, 1 / rows),
    cellByName,
  };
}

/** "AK" mark that sits on the core. */
export function buildMonogramTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = MONOGRAM_TEXTURE_PX;
  canvas.height = MONOGRAM_TEXTURE_PX;
  const context = canvas.getContext('2d');
  if (context) {
    const fontFamily = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    context.font = `700 ${MONOGRAM_FONT_PX}px ${fontFamily}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.shadowColor = MONOGRAM_GLOW;
    context.shadowBlur = MONOGRAM_FONT_PX * MONOGRAM_GLOW_RATIO;
    context.fillStyle = MONOGRAM_COLOR;
    context.fillText(MONOGRAM_TEXT, MONOGRAM_TEXTURE_PX / 2, MONOGRAM_TEXTURE_PX / 2 + MONOGRAM_FONT_PX * MONOGRAM_NUDGE_RATIO);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
