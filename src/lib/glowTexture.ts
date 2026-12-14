import * as THREE from 'three';

const GLOW_TEXTURE_SIZE = 64;
const GLOW_STOPS: readonly (readonly [number, string])[] = [
  [0, 'rgba(255,255,255,1)'],
  [0.25, 'rgba(255,255,255,0.45)'],
  [1, 'rgba(255,255,255,0)'],
];

let glowTexture: THREE.CanvasTexture | null = null;

/** Shared soft radial sprite texture (white, tinted by the material colour). Client-only. */
export function getGlowTexture(): THREE.CanvasTexture {
  if (glowTexture) return glowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = GLOW_TEXTURE_SIZE;
  canvas.height = GLOW_TEXTURE_SIZE;
  const context = canvas.getContext('2d');
  if (context) {
    const half = GLOW_TEXTURE_SIZE / 2;
    const gradient = context.createRadialGradient(half, half, 0, half, half, half);
    GLOW_STOPS.forEach(([stop, color]) => gradient.addColorStop(stop, color));
    context.fillStyle = gradient;
    context.fillRect(0, 0, GLOW_TEXTURE_SIZE, GLOW_TEXTURE_SIZE);
  }
  glowTexture = new THREE.CanvasTexture(canvas);
  return glowTexture;
}
