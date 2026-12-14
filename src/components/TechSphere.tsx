'use client';

import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { TECH_SPHERE_ENTRIES, getMonogram } from '@/data/techStack';
import type { TechCategory, TechSphereEntry } from '@/data/techStack';
import { usePageVisible } from '@/hooks/usePageVisible';
import { isWebGlAvailable } from '@/lib/devicePerformance';
import { readTilt } from '@/lib/deviceTilt';
import { getGlowTexture } from '@/lib/glowTexture';
import { haptic, HAPTIC_SELECT_MS } from '@/lib/haptics';

/* ───────────────────────── constants ───────────────────────── */

export type SphereFilter = TechCategory | 'all';

const COLOR_LIME = '#C6FF3D';
const COLOR_TEAL = '#2DE0C4';

const DPR_NORMAL: [number, number] = [1, 1.5];
const DPR_DEGRADED: [number, number] = [1, 1];

const CAMERA_FOV = 38;
const SPHERE_RADIUS = 2;
const FIT_MARGIN = 1.2;
const ICON_SIZE = 0.66;

const ATLAS_COLS = 8;
const ATLAS_CELL_PX = 128;
/** Lite tier atlas cell: 8 × 64 = 512² texture (phones never need more). */
const ATLAS_CELL_LITE_PX = 64;
const ATLAS_PADDING_PX = 7;
const PLATE_RADIUS_RATIO = 0.27;
const PLATE_BORDER_PX = 4;
const ICON_FILL_RATIO = 0.6;
const DARK_PLATE_TOP = '#16202c';
const DARK_PLATE_BOTTOM = '#0a0f16';
const LIGHT_PLATE = '#f4f6f2';
const MONOGRAM_FONT = '700 40px system-ui, sans-serif';
const MONOGRAM_COLOR = '#C6FF3D';

const AUTO_SPEED_RAD_S = 0.34;
const AUTO_FADE_IN_S = 1.6;
const IDLE_RESUME_MS = 1400;
const DRAG_SENSITIVITY = 0.0105;
const MAX_SPIN_RAD_S = 7;
const INERTIA_DAMP = 2.6;
const VELOCITY_SMOOTHING = 0.35;
const TAP_MAX_MOVE_PX = 9;
const TAP_MAX_MS = 450;
const TAP_RADIUS_MIN_PX = 26;
const TAP_RADIUS_GROWTH = 1.3;
const SELECTION_GLOW_INSET = 0.94;
const ORBIT_TILT = 0.3;
const ORBIT_COUNTER_SPIN = 2;
const DIM_TAP_BLOCK = 0.5;
const LOCK_SLERP_RATE = 5.5;
const MAX_DELTA_S = 0.05;
const LAYOUT_RATE = 5.2;
const STATE_RATE = 7.5;

const FILTERED_RADIUS_FACTOR = 0.52;
const FILTERED_SCALE = 0.48;
const MATCH_SCALE = 1.14;
const SELECTED_SCALE = 1.62;
const SELECTED_PUSH = 0.7;

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const HALF = 0.5;

const GRID_RADIUS_FACTOR = 0.9;
const GRID_DETAIL = 2;
const GRID_OPACITY = 0.07;
const CORE_GLOW_SCALE = 7.2;
const CORE_GLOW_OPACITY = 0.2;
const ORBIT_COUNT = 150;
const ORBIT_RADIUS_MIN = 1.55;
const ORBIT_RADIUS_RANGE = 1.1;
const ORBIT_SPEED = 0.05;
const ORBIT_SIZE = 0.09;
const ORBIT_OPACITY = 0.55;
const SELECTION_GLOW_SCALE = 2.6;
const SELECTION_GLOW_OPACITY = 0.85;

const GYRO_CAMERA_SHIFT = 0.9;
const GYRO_CAMERA_DAMP = 3.4;

const SEED_MULTIPLIER = 16807;
const SEED_MODULUS = 2147483647;
const SEED = 0x51ed;

/* ───────────────────────── shaders ───────────────────────── */

const vertexShader = /* glsl */ `
  attribute vec3 aPos;
  attribute vec2 aCell;
  attribute vec3 aState; // x scale, y dim, z highlight
  attribute vec3 aBrand;
  uniform vec2 uCellSize;
  uniform float uBaseSize;
  uniform float uRadius;
  varying vec2 vUv;
  varying float vFront;
  varying float vDim;
  varying float vHi;
  varying vec3 vBrand;

  void main() {
    vec4 mv = modelViewMatrix * vec4(aPos, 1.0);
    float centerZ = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z;
    vFront = clamp((mv.z - centerZ) / uRadius * 0.5 + 0.5, 0.0, 1.0);
    mv.z += aState.z * ${SELECTED_PUSH.toFixed(2)};
    mv.xy += position.xy * uBaseSize * aState.x;
    gl_Position = projectionMatrix * mv;
    vUv = aCell + (position.xy + 0.5) * uCellSize;
    vDim = aState.y;
    vHi = aState.z;
    vBrand = aBrand;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying float vFront;
  varying float vDim;
  varying float vHi;
  varying vec3 vBrand;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.08) discard;
    float depthShade = mix(0.24, 1.0, smoothstep(0.0, 0.8, vFront));
    float shade = depthShade * mix(1.0, 0.2, vDim);
    vec3 col = tex.rgb * shade;
    col += vBrand * vHi * 0.12 + vec3(vHi * 0.04);
    gl_FragColor = vec4(col, tex.a);
    #include <colorspace_fragment>
  }
`;

/* ───────────────────────── helpers ───────────────────────── */

const SCRATCH_ROTATION = new THREE.Quaternion();
const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * SEED_MULTIPLIER) % SEED_MODULUS;
    return state / SEED_MODULUS;
  };
}

/** `count` points evenly spread on the unit sphere (Fibonacci lattice). */
function fibonacciPoint(index: number, count: number, out: THREE.Vector3): THREE.Vector3 {
  const y = 1 - ((index + HALF) / count) * 2;
  const ring = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = GOLDEN_ANGLE * index;
  return out.set(Math.cos(theta) * ring, y, Math.sin(theta) * ring);
}

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  radius: number,
): void {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + size, y, x + size, y + size, radius);
  context.arcTo(x + size, y + size, x, y + size, radius);
  context.arcTo(x, y + size, x, y, radius);
  context.arcTo(x, y, x + size, y, radius);
  context.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

interface Atlas {
  texture: THREE.CanvasTexture;
  /** Atlas cell per sphere entry (index-aligned with TECH_SPHERE_ENTRIES). */
  cells: THREE.Vector2[];
}

/** One canvas (1024² full / 512² lite) holding every logo on a glass plate → a single texture, a single draw call. */
async function buildAtlas(entries: readonly TechSphereEntry[], cellPx: number): Promise<Atlas> {
  const uniqueIcons = Array.from(new Set(entries.map((entry) => entry.icon)));
  const images = await Promise.all(uniqueIcons.map(loadImage));
  const imageByIcon = new Map(uniqueIcons.map((icon, index) => [icon, images[index]]));

  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * cellPx;
  canvas.height = ATLAS_COLS * cellPx;
  const context = canvas.getContext('2d');
  // all drawing below is authored in 128px-cell units; scale it down for the lite atlas
  context?.scale(cellPx / ATLAS_CELL_PX, cellPx / ATLAS_CELL_PX);
  const cells: THREE.Vector2[] = [];
  const plateSize = ATLAS_CELL_PX - ATLAS_PADDING_PX * 2;

  entries.forEach((entry, index) => {
    const col = index % ATLAS_COLS;
    const row = Math.floor(index / ATLAS_COLS);
    cells.push(new THREE.Vector2(col / ATLAS_COLS, 1 - (row + 1) / ATLAS_COLS));
    if (!context) return;
    const x = col * ATLAS_CELL_PX + ATLAS_PADDING_PX;
    const y = row * ATLAS_CELL_PX + ATLAS_PADDING_PX;
    const radius = plateSize * PLATE_RADIUS_RATIO;

    roundedRect(context, x, y, plateSize, radius);
    if (entry.plate === 'light') {
      context.fillStyle = LIGHT_PLATE;
    } else {
      const gradient = context.createLinearGradient(x, y, x, y + plateSize);
      gradient.addColorStop(0, DARK_PLATE_TOP);
      gradient.addColorStop(1, DARK_PLATE_BOTTOM);
      context.fillStyle = gradient;
    }
    context.fill();
    context.lineWidth = PLATE_BORDER_PX;
    context.strokeStyle = entry.brandColor;
    context.globalAlpha = 0.9;
    roundedRect(context, x + PLATE_BORDER_PX / 2, y + PLATE_BORDER_PX / 2, plateSize - PLATE_BORDER_PX, radius);
    context.stroke();
    context.globalAlpha = 1;

    const image = imageByIcon.get(entry.icon) ?? null;
    const iconSize = plateSize * ICON_FILL_RATIO;
    const iconX = x + (plateSize - iconSize) / 2;
    const iconY = y + (plateSize - iconSize) / 2;
    if (image) {
      context.drawImage(image, iconX, iconY, iconSize, iconSize);
    } else {
      context.font = MONOGRAM_FONT;
      context.fillStyle = entry.plate === 'light' ? '#0a0f16' : MONOGRAM_COLOR;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(getMonogram(entry.name), x + plateSize / 2, y + plateSize / 2);
    }
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return { texture, cells };
}

/* ───────────────────────── scene ───────────────────────── */

interface SphereSceneProps {
  atlas: Atlas;
  filter: SphereFilter;
  selectedName: string | null;
  onSelect: (name: string | null) => void;
  degraded: boolean;
  onFirstFrame: () => void;
}

function SphereScene({ atlas, filter, selectedName, onSelect, degraded, onFirstFrame }: SphereSceneProps) {
  const entries = TECH_SPHERE_ENTRIES;
  const count = entries.length;
  const { camera, gl, size } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const selectionGlowRef = useRef<THREE.Sprite>(null);
  const orbitRef = useRef<THREE.Points>(null);
  const firstFrameRef = useRef(false);

  const interaction = useRef({
    dragging: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startTime: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    velocityX: 0,
    velocityY: 0,
    lastInteraction: 0,
    autoWeight: 0,
    lock: null as THREE.Quaternion | null,
  });

  /* instanced billboards */
  const resources = useMemo(() => {
    const base = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = base.index;
    geometry.setAttribute('position', base.getAttribute('position'));
    geometry.setAttribute('uv', base.getAttribute('uv'));
    geometry.instanceCount = count;

    const positions = new Float32Array(count * 3);
    const states = new Float32Array(count * 3);
    const cellData = new Float32Array(count * 2);
    const brands = new Float32Array(count * 3);
    const color = new THREE.Color();
    const point = new THREE.Vector3();
    const dirs = entries.map((_, index) => fibonacciPoint(index, count, new THREE.Vector3()));
    entries.forEach((entry, index) => {
      point.copy(dirs[index]).multiplyScalar(SPHERE_RADIUS);
      positions.set([point.x, point.y, point.z], index * 3);
      states.set([1, 0, 0], index * 3);
      cellData.set([atlas.cells[index].x, atlas.cells[index].y], index * 2);
      color.set(entry.brandColor);
      brands.set([color.r, color.g, color.b], index * 3);
    });
    const posAttr = new THREE.InstancedBufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
    const stateAttr = new THREE.InstancedBufferAttribute(states, 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aPos', posAttr);
    geometry.setAttribute('aState', stateAttr);
    geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cellData, 2));
    geometry.setAttribute('aBrand', new THREE.InstancedBufferAttribute(brands, 3));

    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uMap: { value: atlas.texture },
        uCellSize: { value: new THREE.Vector2(1 / ATLAS_COLS, 1 / ATLAS_COLS) },
        uBaseSize: { value: ICON_SIZE },
        uRadius: { value: SPHERE_RADIUS },
      },
      alphaToCoverage: true,
    });

    const gridGeometry = new THREE.EdgesGeometry(
      new THREE.IcosahedronGeometry(SPHERE_RADIUS * GRID_RADIUS_FACTOR, GRID_DETAIL),
    );
    const gridMaterial = new THREE.LineBasicMaterial({
      color: COLOR_LIME,
      transparent: true,
      opacity: GRID_OPACITY,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMaterial = new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color: COLOR_LIME,
      transparent: true,
      opacity: CORE_GLOW_OPACITY,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const selectionMaterial = new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color: COLOR_LIME,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const random = seededRandom(SEED);
    const orbitPositions = new Float32Array(ORBIT_COUNT * 3);
    for (let i = 0; i < ORBIT_COUNT; i += 1) {
      const radius = ORBIT_RADIUS_MIN + random() * ORBIT_RADIUS_RANGE;
      const theta = random() * Math.PI * 2;
      const cosPhi = random() * 2 - 1;
      const ring = Math.sqrt(1 - cosPhi * cosPhi);
      orbitPositions.set([Math.cos(theta) * ring * radius, cosPhi * radius, Math.sin(theta) * ring * radius], i * 3);
    }
    const orbitGeometry = new THREE.BufferGeometry();
    orbitGeometry.setAttribute('position', new THREE.BufferAttribute(orbitPositions, 3));
    const orbitMaterial = new THREE.PointsMaterial({
      size: ORBIT_SIZE,
      map: getGlowTexture(),
      color: COLOR_TEAL,
      transparent: true,
      opacity: ORBIT_OPACITY,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });

    return {
      dirs,
      geometry,
      material,
      posAttr,
      stateAttr,
      gridGeometry,
      gridMaterial,
      coreMaterial,
      selectionMaterial,
      orbitGeometry,
      orbitMaterial,
      target: positions.slice(),
      targetState: states.slice(),
      brandColors: entries.map((entry) => new THREE.Color(entry.brandColor)),
    };
  }, [atlas, count, entries]);

  useEffect(
    () => () => {
      resources.geometry.dispose();
      resources.material.dispose();
      resources.gridGeometry.dispose();
      resources.gridMaterial.dispose();
      resources.coreMaterial.dispose();
      resources.selectionMaterial.dispose();
      resources.orbitGeometry.dispose();
      resources.orbitMaterial.dispose();
      atlas.texture.dispose();
    },
    [resources, atlas],
  );

  /* fit the sphere to the stage width */
  useEffect(() => {
    const perspective = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(size.height, 1);
    const halfFov = THREE.MathUtils.degToRad(perspective.fov) / 2;
    const fitDistance = (SPHERE_RADIUS * FIT_MARGIN) / (Math.tan(halfFov) * Math.min(aspect, 1));
    perspective.position.set(0, 0, Math.max(fitDistance, SPHERE_RADIUS * 3));
    perspective.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  /* layout targets follow the filter */
  const selectedIndex = useMemo(
    () => (selectedName ? entries.findIndex((entry) => entry.name === selectedName) : -1),
    [entries, selectedName],
  );

  useEffect(() => {
    const { dirs, target, targetState } = resources;
    const matched = entries.map((entry) => filter === 'all' || entry.categories.includes(filter));
    const matchedCount = matched.filter(Boolean).length;
    const point = new THREE.Vector3();
    let rank = 0;
    entries.forEach((_, index) => {
      if (filter === 'all') {
        point.copy(dirs[index]).multiplyScalar(SPHERE_RADIUS);
        targetState.set([1, 0, 0], index * 3);
      } else if (matched[index]) {
        fibonacciPoint(rank, matchedCount, point).multiplyScalar(SPHERE_RADIUS);
        rank += 1;
        targetState.set([MATCH_SCALE, 0, 0], index * 3);
      } else {
        point.copy(dirs[index]).multiplyScalar(SPHERE_RADIUS * FILTERED_RADIUS_FACTOR);
        targetState.set([FILTERED_SCALE, 1, 0], index * 3);
      }
      target.set([point.x, point.y, point.z], index * 3);
    });
  }, [entries, filter, resources]);

  /* selection: highlight + rotate it to face the camera */
  useEffect(() => {
    const state = interaction.current;
    if (selectedIndex < 0) {
      state.lock = null;
      return;
    }
    const direction = new THREE.Vector3(
      resources.target[selectedIndex * 3],
      resources.target[selectedIndex * 3 + 1],
      resources.target[selectedIndex * 3 + 2],
    ).normalize();
    state.lock = new THREE.Quaternion().setFromUnitVectors(direction, new THREE.Vector3(0, 0, 1));
    state.lastInteraction = performance.now();
    resources.selectionMaterial.color.copy(resources.brandColors[selectedIndex]);
  }, [selectedIndex, resources]);

  /* pointer: drag to spin (trackball), tap to select */
  useEffect(() => {
    const element = gl.domElement;
    const state = interaction.current;
    const group = groupRef.current;
    const worldPoint = new THREE.Vector3();
    const rotation = SCRATCH_ROTATION;
    const axisX = AXIS_X;
    const axisY = AXIS_Y;

    const pickAt = (clientX: number, clientY: number): string | null => {
      if (!group) return null;
      const rect = element.getBoundingClientRect();
      const perspective = camera as THREE.PerspectiveCamera;
      let best: { index: number; distance: number; z: number } | null = null;
      group.updateMatrixWorld();
      const centerZ = new THREE.Vector3().setFromMatrixPosition(group.matrixWorld).project(perspective).z;
      for (let index = 0; index < count; index += 1) {
        if (resources.targetState[index * 3 + 1] > DIM_TAP_BLOCK) continue; // dimmed by the filter: not tappable
        worldPoint
          .set(resources.posAttr.getX(index), resources.posAttr.getY(index), resources.posAttr.getZ(index))
          .applyMatrix4(group.matrixWorld)
          .project(perspective);
        if (worldPoint.z > centerZ) continue; // farther than the sphere centre: back hemisphere
        const screenX = (worldPoint.x * HALF + HALF) * rect.width + rect.left;
        const screenY = (-worldPoint.y * HALF + HALF) * rect.height + rect.top;
        const distance = Math.hypot(screenX - clientX, screenY - clientY);
        const radius = Math.max(TAP_RADIUS_MIN_PX, (rect.width / (SPHERE_RADIUS * FIT_MARGIN * 2)) * ICON_SIZE * HALF * TAP_RADIUS_GROWTH);
        if (distance <= radius && (!best || worldPoint.z < best.z)) best = { index, distance, z: worldPoint.z };
      }
      return best ? entries[best.index].name : null;
    };

    const onDown = (event: PointerEvent): void => {
      if (!event.isPrimary) return;
      element.setPointerCapture?.(event.pointerId);
      state.dragging = true;
      state.pointerId = event.pointerId;
      state.startX = event.clientX;
      state.startY = event.clientY;
      state.lastX = event.clientX;
      state.lastY = event.clientY;
      state.startTime = performance.now();
      state.lastTime = state.startTime;
      state.velocityX = 0;
      state.velocityY = 0;
      state.lastInteraction = state.startTime;
      state.autoWeight = 0;
      state.lock = null;
    };

    const onMove = (event: PointerEvent): void => {
      if (!state.dragging || event.pointerId !== state.pointerId || !group) return;
      const now = performance.now();
      const dx = event.clientX - state.lastX;
      const dy = event.clientY - state.lastY;
      const dt = Math.max((now - state.lastTime) / 1000, 0.001);
      rotation.setFromAxisAngle(axisY, dx * DRAG_SENSITIVITY);
      group.quaternion.premultiply(rotation);
      rotation.setFromAxisAngle(axisX, dy * DRAG_SENSITIVITY);
      group.quaternion.premultiply(rotation);
      state.velocityX += ((dx * DRAG_SENSITIVITY) / dt - state.velocityX) * VELOCITY_SMOOTHING;
      state.velocityY += ((dy * DRAG_SENSITIVITY) / dt - state.velocityY) * VELOCITY_SMOOTHING;
      state.lastX = event.clientX;
      state.lastY = event.clientY;
      state.lastTime = now;
      state.lastInteraction = now;
    };

    const onUp = (event: PointerEvent): void => {
      if (!state.dragging || event.pointerId !== state.pointerId) return;
      state.dragging = false;
      const now = performance.now();
      const moved = Math.hypot(event.clientX - state.startX, event.clientY - state.startY);
      const isTap = event.type === 'pointerup' && moved < TAP_MAX_MOVE_PX && now - state.startTime < TAP_MAX_MS;
      state.lastInteraction = now;
      if (isTap) {
        state.velocityX = 0;
        state.velocityY = 0;
        const picked = pickAt(event.clientX, event.clientY);
        if (picked) haptic(HAPTIC_SELECT_MS);
        onSelect(picked && picked === selectedName ? null : picked);
      } else {
        state.velocityX = THREE.MathUtils.clamp(state.velocityX, -MAX_SPIN_RAD_S, MAX_SPIN_RAD_S);
        state.velocityY = THREE.MathUtils.clamp(state.velocityY, -MAX_SPIN_RAD_S, MAX_SPIN_RAD_S);
      }
    };

    element.addEventListener('pointerdown', onDown);
    element.addEventListener('pointermove', onMove);
    element.addEventListener('pointerup', onUp);
    element.addEventListener('pointercancel', onUp);
    return () => {
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerup', onUp);
      element.removeEventListener('pointercancel', onUp);
    };
  }, [gl, camera, count, entries, onSelect, resources, selectedName]);

  useFrame((frameState, rawDelta) => {
    const delta = Math.min(rawDelta, MAX_DELTA_S);
    const group = groupRef.current;
    if (!group) return;
    const state = interaction.current;
    const now = performance.now();
    if (!firstFrameRef.current) {
      firstFrameRef.current = true;
      onFirstFrame();
    }

    /* rotation: lock-on → drag → inertia + auto-spin */
    if (state.lock && !state.dragging) {
      group.quaternion.slerp(state.lock, 1 - Math.exp(-LOCK_SLERP_RATE * delta));
    } else if (!state.dragging) {
      const idle = now - state.lastInteraction > IDLE_RESUME_MS;
      state.autoWeight = THREE.MathUtils.clamp(state.autoWeight + (idle ? delta : -delta) / AUTO_FADE_IN_S, 0, 1);
      const spinY = state.velocityX + AUTO_SPEED_RAD_S * state.autoWeight;
      SCRATCH_ROTATION.setFromAxisAngle(AXIS_Y, spinY * delta);
      group.quaternion.premultiply(SCRATCH_ROTATION);
      SCRATCH_ROTATION.setFromAxisAngle(AXIS_X, state.velocityY * delta);
      group.quaternion.premultiply(SCRATCH_ROTATION);
      const damp = Math.exp(-INERTIA_DAMP * delta);
      state.velocityX *= damp;
      state.velocityY *= damp;
    }
    group.quaternion.normalize();

    /* instance positions / scale / dim / highlight ease toward their targets */
    const { posAttr, stateAttr, target, targetState } = resources;
    const posArray = posAttr.array as Float32Array;
    const stateArray = stateAttr.array as Float32Array;
    const layoutK = 1 - Math.exp(-LAYOUT_RATE * delta);
    const stateK = 1 - Math.exp(-STATE_RATE * delta);
    for (let index = 0; index < count; index += 1) {
      const base = index * 3;
      for (let axis = 0; axis < 3; axis += 1) {
        posArray[base + axis] += (target[base + axis] - posArray[base + axis]) * layoutK;
      }
      const isSelected = index === selectedIndex;
      const wantedScale = isSelected ? SELECTED_SCALE : targetState[base];
      stateArray[base] += (wantedScale - stateArray[base]) * stateK;
      stateArray[base + 1] += (targetState[base + 1] - stateArray[base + 1]) * stateK;
      stateArray[base + 2] += ((isSelected ? 1 : 0) - stateArray[base + 2]) * stateK;
    }
    posAttr.needsUpdate = true;
    stateAttr.needsUpdate = true;

    /* selection halo sits just behind the chosen plate */
    const glow = selectionGlowRef.current;
    if (glow) {
      if (selectedIndex >= 0) {
        glow.position.set(posArray[selectedIndex * 3], posArray[selectedIndex * 3 + 1], posArray[selectedIndex * 3 + 2]).multiplyScalar(SELECTION_GLOW_INSET);
        resources.selectionMaterial.opacity += (SELECTION_GLOW_OPACITY - resources.selectionMaterial.opacity) * stateK;
      } else {
        resources.selectionMaterial.opacity += (0 - resources.selectionMaterial.opacity) * stateK;
      }
      glow.scale.setScalar(SELECTION_GLOW_SCALE);
    }

    if (orbitRef.current && !degraded) {
      orbitRef.current.rotation.y -= delta * ORBIT_SPEED * ORBIT_COUNTER_SPIN;
      orbitRef.current.rotation.x = Math.sin(frameState.clock.elapsedTime * ORBIT_SPEED) * ORBIT_TILT;
    }

    /* gyro parallax on the camera */
    const tilt = readTilt();
    const targetX = tilt.active ? tilt.x * GYRO_CAMERA_SHIFT : 0;
    const targetY = tilt.active ? -tilt.y * GYRO_CAMERA_SHIFT * HALF : 0;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, targetX, GYRO_CAMERA_DAMP, delta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY, GYRO_CAMERA_DAMP, delta);
    camera.lookAt(0, 0, 0);
  });

  return (
    <>
      <sprite material={resources.coreMaterial} scale={[CORE_GLOW_SCALE, CORE_GLOW_SCALE, 1]} />
      {!degraded && <points ref={orbitRef} geometry={resources.orbitGeometry} material={resources.orbitMaterial} />}
      <group ref={groupRef}>
        {!degraded && <lineSegments geometry={resources.gridGeometry} material={resources.gridMaterial} />}
        <sprite ref={selectionGlowRef} material={resources.selectionMaterial} />
        <mesh geometry={resources.geometry} material={resources.material} frustumCulled={false} />
      </group>
    </>
  );
}

/* ───────────────────────── safety net ───────────────────────── */

class SphereErrorBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(): void {
    this.props.onFail();
  }

  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

/* ───────────────────────── public component ───────────────────────── */

export interface TechSphereProps {
  /** Render only while the stage is near the viewport. */
  active: boolean;
  filter: SphereFilter;
  selectedName: string | null;
  onSelect: (name: string | null) => void;
  onUnavailable: () => void;
  onReady: () => void;
  lowEnd: boolean;
}

export default function TechSphere({
  active,
  filter,
  selectedName,
  onSelect,
  onUnavailable,
  onReady,
  lowEnd,
}: TechSphereProps) {
  const pageVisible = usePageVisible();
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [degraded, setDegraded] = useState(false);

  useEffect(() => {
    if (!isWebGlAvailable()) {
      onUnavailable();
      return undefined;
    }
    let cancelled = false;
    buildAtlas(TECH_SPHERE_ENTRIES, lowEnd ? ATLAS_CELL_LITE_PX : ATLAS_CELL_PX)
      .then((built) => {
        if (!cancelled) setAtlas(built);
      })
      .catch(() => onUnavailable());
    return () => {
      cancelled = true;
    };
  }, [onUnavailable, lowEnd]);

  const handleCreated = useCallback(
    ({ gl }: { gl: THREE.WebGLRenderer }) => {
      gl.domElement.style.touchAction = 'pan-y';
      gl.domElement.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        // a deliberate unmount (forceContextLoss on a detached canvas) is not a failure
        if (!gl.domElement.isConnected) return;
        onUnavailable();
      });
    },
    [onUnavailable],
  );

  const lite = lowEnd || degraded;

  return (
    <div className="absolute inset-0" aria-hidden="true">
      {atlas && (
        <SphereErrorBoundary onFail={onUnavailable}>
          <Canvas
            flat
            dpr={lite ? DPR_DEGRADED : DPR_NORMAL}
            frameloop={active && pageVisible ? 'always' : 'never'}
            camera={{ fov: CAMERA_FOV, near: 0.1, far: 60, position: [0, 0, 11] }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false }}
            onCreated={handleCreated}
          >
            <PerformanceMonitor onDecline={() => setDegraded(true)} />
            <SphereScene
              atlas={atlas}
              filter={filter}
              selectedName={selectedName}
              onSelect={onSelect}
              degraded={lite}
              onFirstFrame={onReady}
            />
          </Canvas>
        </SphereErrorBoundary>
      )}
    </div>
  );
}
