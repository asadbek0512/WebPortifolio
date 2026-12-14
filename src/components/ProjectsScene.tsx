'use client';

import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { MutableRefObject, ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor, useTexture } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { shapeProgress } from '@/lib/projectsTimeline';
import type { ProjectImageFit } from '@/data/projects';
import { usePageVisible } from '@/hooks/usePageVisible';

/* ───────────────────────── constants ───────────────────────── */

const COLOR_LIME = '#C6FF3D';
const COLOR_BACKGROUND = '#05070A';
const COLOR_BODY = '#0a1017';

const DPR_RANGE: [number, number] = [1, 1.75];
const DPR_DEGRADED = 1;
const MSAA_SAMPLES = 4;
const MAX_DELTA_S = 0.05;

// camera
const CAMERA_FOV = 38;
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 120;
const CAMERA_DISTANCE = 7.4;
/** Fraction of the viewport width the active card is pushed to the right (room for the HTML panel). */
const VIEW_SHIFT = 0.17;
const CAMERA_POINTER_X = 0.55;
const CAMERA_POINTER_Y = 0.3;
const CAMERA_LOOK_POINTER_X = 0.35;
const CAMERA_BANK = 0.018;
const CAMERA_DAMP = 3;
const TIME_DAMP = 7;
const TANGENT_EPSILON = 0.0001;

// path & cards
const CARD_WIDTH = 4;
const CARD_ASPECT = 1.6;
const CARD_HEIGHT = CARD_WIDTH / CARD_ASPECT;
const CARD_SPACING = 9.5;
const PATH_X: readonly number[] = [0.4, -2.3, 2.1, -1.7, 1.5];
const PATH_Y: readonly number[] = [0, 0.55, -0.45, 0.4, -0.2];
const CATMULL_TENSION = 0.5;
const CONTAIN_FILL = 0.88;
const BORDER_SCALE = 1.012;
const GLOW_SCALE = 1.5;
const LAYER_GLOW = -0.03;
const LAYER_BORDER = -0.006;
const LAYER_BODY = 0;
const LAYER_FALLBACK = 0.003;
const LAYER_IMAGE = 0.006;
const LAYER_OVERLAY = 0.009;

// card motion
const FLOAT_AMPLITUDE = 0.07;
const FLOAT_SPEED = 0.7;
const FLOAT_PHASE = 1.3;
const ACTIVE_FALLOFF = 0.75;
const SHADE_IDLE = 0.3;
const SHADE_ACTIVE = 0.96;
const SCALE_BOOST = 0.05;
const YAW_PER_OFFSET = 0.32;
const YAW_LIMIT = 1.5;
const POINTER_YAW = 0.2;
const POINTER_PITCH = 0.12;
const TILT_DAMP = 4;
const NEAR_FADE_START = 2.6;
const NEAR_FADE_END = 6.4;
const FAR_FADE_START = 17;
const FAR_FADE_END = 30;
const GLOW_OPACITY = 0.46;
const BORDER_IDLE_OPACITY = 0.3;
const BORDER_ACTIVE_OPACITY = 0.95;

// textures
const TEXTURE_MAX_ANISOTROPY = 8;
const IMAGE_REQUEST_WIDTH = 1280;
const IMAGE_REQUEST_QUALITY = 80;
const ALPHA_TEXTURE_W = 512;
const ALPHA_TEXTURE_H = Math.round(ALPHA_TEXTURE_W / CARD_ASPECT);
const CORNER_RADIUS_PX = 34;
const BORDER_STROKE_PX = 3;
const GLOW_BLUR_PX = 46;
const GLOW_TEXTURE_PAD = 1.6;
const OVERLAY_W = 1024;
const OVERLAY_H = Math.round(OVERLAY_W / CARD_ASPECT);
const OVERLAY_PAD = 44;
const OVERLAY_TITLE_PX = 54;
const OVERLAY_INDEX_PX = 22;
const OVERLAY_SHADE_START = 0.58;
const FALLBACK_LETTER_PX = 250;
const FONT_STACK = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';

// dust & gates
const DUST_COUNT = 700;
const DUST_SPREAD_X = 30;
const DUST_SPREAD_Y = 16;
const DUST_Z_FRONT = 8;
const DUST_Z_TAIL = 18;
const DUST_SIZE = 0.06;
const DUST_OPACITY = 0.55;
const DUST_DRIFT = 0.02;
const GATE_RADIUS = 4.8;
const GATE_SEGMENTS = 96;
const GATE_OPACITY = 0.22;

// post fx
const BLOOM_INTENSITY = 0.95;
const BLOOM_THRESHOLD = 0.9;
const BLOOM_SMOOTHING = 0.25;
const BLOOM_RADIUS = 0.72;

const FOG_NEAR = 9;
const FOG_FAR = 40;

/* ───────────────────────── helpers ───────────────────────── */

function smoothStep(edge0: number, edge1: number, value: number): number {
  return THREE.MathUtils.smoothstep(value, edge0, edge1);
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d canvas context unavailable');
  return [canvas, ctx];
}

function canvasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = TEXTURE_MAX_ANISOTROPY;
  return texture;
}

/** Rounded-rect mask; three reads the green channel of `alphaMap`. */
function createMaskTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(ALPHA_TEXTURE_W, ALPHA_TEXTURE_H);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, ALPHA_TEXTURE_W, ALPHA_TEXTURE_H);
  ctx.fillStyle = '#fff';
  roundedRectPath(ctx, 0, 0, ALPHA_TEXTURE_W, ALPHA_TEXTURE_H, CORNER_RADIUS_PX / 2);
  ctx.fill();
  return canvasTexture(canvas);
}

function createBorderTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(OVERLAY_W, OVERLAY_H);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = BORDER_STROKE_PX;
  roundedRectPath(
    ctx,
    BORDER_STROKE_PX,
    BORDER_STROKE_PX,
    OVERLAY_W - BORDER_STROKE_PX * 2,
    OVERLAY_H - BORDER_STROKE_PX * 2,
    CORNER_RADIUS_PX,
  );
  ctx.stroke();
  return canvasTexture(canvas);
}

function createGlowTexture(): THREE.CanvasTexture {
  const width = Math.round(OVERLAY_W * GLOW_TEXTURE_PAD);
  const height = Math.round(OVERLAY_H * GLOW_TEXTURE_PAD);
  const [canvas, ctx] = createCanvas(width, height);
  ctx.filter = `blur(${GLOW_BLUR_PX}px)`;
  ctx.fillStyle = '#fff';
  const insetX = (width - OVERLAY_W) / 2;
  const insetY = (height - OVERLAY_H) / 2;
  roundedRectPath(ctx, insetX, insetY, OVERLAY_W, OVERLAY_H, CORNER_RADIUS_PX);
  ctx.fill();
  return canvasTexture(canvas);
}

function drawFallback(
  canvas: HTMLCanvasElement,
  tint: readonly [string, string],
  letter: string,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, tint[0]);
  gradient.addColorStop(1, tint[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(198,255,61,0.16)';
  ctx.font = `700 ${FALLBACK_LETTER_PX}px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, canvas.width / 2, canvas.height / 2);
}

function drawOverlay(canvas: HTMLCanvasElement, title: string, index: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  roundedRectPath(ctx, 0, 0, canvas.width, canvas.height, CORNER_RADIUS_PX);
  ctx.clip();
  const shade = ctx.createLinearGradient(0, canvas.height * OVERLAY_SHADE_START, 0, canvas.height);
  shade.addColorStop(0, 'rgba(5,7,10,0)');
  shade.addColorStop(1, 'rgba(5,7,10,0.88)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOR_LIME;
  ctx.font = `600 ${OVERLAY_INDEX_PX}px ${FONT_STACK}`;
  ctx.fillText(String(index + 1).padStart(2, '0'), OVERLAY_PAD, canvas.height - OVERLAY_PAD - OVERLAY_TITLE_PX - 8);
  ctx.fillStyle = '#F2F5F0';
  ctx.font = `600 ${OVERLAY_TITLE_PX}px ${FONT_STACK}`;
  ctx.fillText(title, OVERLAY_PAD, canvas.height - OVERLAY_PAD);
}

function imageUrl(path: string): string {
  return `/_next/image?url=${encodeURIComponent(path)}&w=${IMAGE_REQUEST_WIDTH}&q=${IMAGE_REQUEST_QUALITY}`;
}

/* ───────────────────────── card state ───────────────────────── */

interface CardState {
  opacity: number;
  shade: number;
}

type FadeMaterial = THREE.MeshBasicMaterial;

/** Per-frame sync of a material with the owning card's fade / shade. */
function useCardFade(materialRef: MutableRefObject<FadeMaterial | null>, stateRef: MutableRefObject<CardState>): void {
  useFrame(() => {
    const material = materialRef.current;
    if (!material) return;
    material.opacity = stateRef.current.opacity;
    material.color.setScalar(stateRef.current.shade);
  });
}

/* ───────────────────────── card faces ───────────────────────── */

interface FaceProps {
  stateRef: MutableRefObject<CardState>;
  mask: THREE.Texture;
}

interface FallbackFaceProps extends FaceProps {
  tint: readonly [string, string];
  letter: string;
}

function FallbackFace({ stateRef, mask, tint, letter }: FallbackFaceProps) {
  const materialRef = useRef<FadeMaterial>(null);
  const texture = useMemo(() => {
    const [canvas] = createCanvas(ALPHA_TEXTURE_W, ALPHA_TEXTURE_H);
    drawFallback(canvas, tint, letter);
    return canvasTexture(canvas);
  }, [tint, letter]);
  useEffect(() => () => texture.dispose(), [texture]);
  useCardFade(materialRef, stateRef);
  return (
    <mesh position={[0, 0, LAYER_FALLBACK]}>
      <planeGeometry args={[CARD_WIDTH, CARD_HEIGHT]} />
      <meshBasicMaterial
        ref={materialRef}
        map={texture}
        alphaMap={mask}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

interface ProjectImageProps extends FaceProps {
  path: string;
  fit: ProjectImageFit;
}

function ProjectImage({ stateRef, mask, path, fit }: ProjectImageProps) {
  const url = imageUrl(path);
  const texture = useTexture(url);
  const maxAnisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy());
  const materialRef = useRef<FadeMaterial>(null);

  const [planeWidth, planeHeight] = useMemo((): [number, number] => {
    const image = texture.image as HTMLImageElement | undefined;
    const imageWidth = image?.naturalWidth || image?.width || 1;
    const imageHeight = image?.naturalHeight || image?.height || 1;
    const imageAspect = imageWidth / imageHeight;
    if (fit === 'contain') {
      const height = CARD_HEIGHT * CONTAIN_FILL;
      return [height * imageAspect, height];
    }
    return [CARD_WIDTH, CARD_HEIGHT];
  }, [texture, fit]);

  useLayoutEffect(() => {
    const image = texture.image as HTMLImageElement | undefined;
    const imageWidth = image?.naturalWidth || image?.width || 1;
    const imageHeight = image?.naturalHeight || image?.height || 1;
    const imageAspect = imageWidth / imageHeight;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(TEXTURE_MAX_ANISOTROPY, maxAnisotropy);
    if (fit === 'cover') {
      // object-fit: cover anchored to the top, like the old carousel
      if (imageAspect > CARD_ASPECT) {
        texture.repeat.set(CARD_ASPECT / imageAspect, 1);
        texture.offset.set((1 - texture.repeat.x) / 2, 0);
      } else {
        texture.repeat.set(1, imageAspect / CARD_ASPECT);
        texture.offset.set(0, 1 - texture.repeat.y);
      }
    }
    texture.needsUpdate = true;
  }, [texture, fit, maxAnisotropy]);

  useEffect(
    () => () => {
      texture.dispose();
      useTexture.clear(url);
    },
    [texture, url],
  );

  useCardFade(materialRef, stateRef);

  return (
    <mesh position={[0, 0, LAYER_IMAGE]}>
      <planeGeometry args={[planeWidth, planeHeight]} />
      <meshBasicMaterial
        ref={materialRef}
        map={texture}
        alphaMap={fit === 'cover' ? mask : null}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

interface FaceBoundaryProps {
  children: ReactNode;
}

/** A missing screenshot must never take the whole canvas down — the fallback face stays. */
class FaceBoundary extends Component<FaceBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

/* ───────────────────────── card ───────────────────────── */

export interface SceneProject {
  id: string;
  title: string;
  image: string;
  fit: ProjectImageFit;
  tint: readonly [string, string];
}

interface SharedTextures {
  mask: THREE.Texture;
  border: THREE.Texture;
  glow: THREE.Texture;
}

interface CardProps {
  project: SceneProject;
  index: number;
  position: THREE.Vector3;
  timeRef: MutableRefObject<number>;
  shared: SharedTextures;
}

function ProjectCard({ project, index, position, timeRef, shared }: CardProps) {
  const groupRef = useRef<THREE.Group>(null);
  const stateRef = useRef<CardState>({ opacity: 0, shade: SHADE_IDLE });
  const glowRef = useRef<THREE.MeshBasicMaterial>(null);
  const borderRef = useRef<THREE.MeshBasicMaterial>(null);
  const bodyRef = useRef<THREE.MeshBasicMaterial>(null);
  const overlayRef = useRef<THREE.MeshBasicMaterial>(null);
  const pointer = useThree((state) => state.pointer);

  const overlayTexture = useMemo(() => {
    const [canvas] = createCanvas(OVERLAY_W, OVERLAY_H);
    drawOverlay(canvas, project.title, index);
    return canvasTexture(canvas);
  }, [project.title, index]);

  useEffect(() => {
    // webfonts may not be ready on the first draw — repaint once they are
    let cancelled = false;
    document.fonts.ready
      .then(() => {
        if (cancelled) return;
        drawOverlay(overlayTexture.image as HTMLCanvasElement, project.title, index);
        overlayTexture.needsUpdate = true;
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      overlayTexture.dispose();
    };
  }, [overlayTexture, project.title, index]);

  useCardFade(bodyRef, stateRef);
  useCardFade(overlayRef, stateRef);

  useFrame(({ clock }, rawDelta) => {
    const group = groupRef.current;
    if (!group) return;
    const delta = Math.min(rawDelta, MAX_DELTA_S);
    const offset = index - timeRef.current;
    const weight = 1 - smoothStep(0, ACTIVE_FALLOFF, Math.abs(offset));
    const front = CAMERA_DISTANCE + offset * CARD_SPACING;
    const nearFade = smoothStep(NEAR_FADE_START, NEAR_FADE_END, front);
    const farFade = 1 - smoothStep(FAR_FADE_START, FAR_FADE_END, front);
    const state = stateRef.current;
    state.opacity = nearFade * farFade;
    state.shade = THREE.MathUtils.lerp(SHADE_IDLE, SHADE_ACTIVE, weight);

    group.visible = state.opacity > 0.002;
    group.position.y =
      position.y + Math.sin(clock.elapsedTime * FLOAT_SPEED + index * FLOAT_PHASE) * FLOAT_AMPLITUDE;
    const yaw =
      THREE.MathUtils.clamp(offset, -YAW_LIMIT, YAW_LIMIT) * YAW_PER_OFFSET + pointer.x * POINTER_YAW * weight;
    const pitch = -pointer.y * POINTER_PITCH * weight;
    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, yaw, TILT_DAMP, delta);
    group.rotation.x = THREE.MathUtils.damp(group.rotation.x, pitch, TILT_DAMP, delta);
    group.scale.setScalar(1 + weight * SCALE_BOOST);

    if (glowRef.current) glowRef.current.opacity = weight * GLOW_OPACITY * state.opacity;
    if (borderRef.current) {
      borderRef.current.opacity =
        THREE.MathUtils.lerp(BORDER_IDLE_OPACITY, BORDER_ACTIVE_OPACITY, weight) * state.opacity;
    }
  });

  return (
    <group ref={groupRef} position={position} visible={false}>
      <mesh position={[0, 0, LAYER_GLOW]}>
        <planeGeometry args={[CARD_WIDTH * GLOW_SCALE, CARD_HEIGHT * GLOW_SCALE]} />
        <meshBasicMaterial
          ref={glowRef}
          map={shared.glow}
          color={COLOR_LIME}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0, LAYER_BORDER]} scale={[BORDER_SCALE, BORDER_SCALE, 1]}>
        <planeGeometry args={[CARD_WIDTH, CARD_HEIGHT]} />
        <meshBasicMaterial
          ref={borderRef}
          map={shared.border}
          color={COLOR_LIME}
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0, LAYER_BODY]}>
        <planeGeometry args={[CARD_WIDTH, CARD_HEIGHT]} />
        <meshBasicMaterial
          ref={bodyRef}
          color={COLOR_BODY}
          alphaMap={shared.mask}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <FallbackFace
        stateRef={stateRef}
        mask={shared.mask}
        tint={project.tint}
        letter={project.title.charAt(0)}
      />
      <FaceBoundary>
        <Suspense fallback={null}>
          <ProjectImage stateRef={stateRef} mask={shared.mask} path={project.image} fit={project.fit} />
        </Suspense>
      </FaceBoundary>
      <mesh position={[0, 0, LAYER_OVERLAY]}>
        <planeGeometry args={[CARD_WIDTH, CARD_HEIGHT]} />
        <meshBasicMaterial
          ref={overlayRef}
          map={overlayTexture}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/* ───────────────────────── environment ───────────────────────── */

function Dust({ depth }: { depth: number }) {
  const pointsRef = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const positions = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * DUST_SPREAD_X;
      positions[i * 3 + 1] = (Math.random() - 0.5) * DUST_SPREAD_Y;
      positions[i * 3 + 2] = DUST_Z_FRONT - Math.random() * (depth + DUST_Z_FRONT + DUST_Z_TAIL);
    }
    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return buffer;
  }, [depth]);
  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: COLOR_LIME,
        size: DUST_SIZE,
        sizeAttenuation: true,
        transparent: true,
        opacity: DUST_OPACITY,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  useFrame((_, rawDelta) => {
    if (pointsRef.current) pointsRef.current.rotation.z += Math.min(rawDelta, MAX_DELTA_S) * DUST_DRIFT;
  });
  return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />;
}

function Gates({ curve, gapCount }: { curve: THREE.CatmullRomCurve3; gapCount: number }) {
  const resources = useMemo(() => {
    const ring: THREE.Vector3[] = [];
    for (let i = 0; i < GATE_SEGMENTS; i += 1) {
      const angle = (i / GATE_SEGMENTS) * Math.PI * 2;
      ring.push(new THREE.Vector3(Math.cos(angle) * GATE_RADIUS, Math.sin(angle) * GATE_RADIUS, 0));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(ring);
    const material = new THREE.LineBasicMaterial({
      color: COLOR_LIME,
      transparent: true,
      opacity: GATE_OPACITY,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const centers = Array.from({ length: gapCount }, (_, i) => curve.getPoint((i + 0.5) / gapCount));
    return { geometry, material, centers };
  }, [curve, gapCount]);
  useEffect(
    () => () => {
      resources.geometry.dispose();
      resources.material.dispose();
    },
    [resources],
  );
  return (
    <>
      {resources.centers.map((center) => (
        <lineLoop
          key={center.z}
          position={center}
          geometry={resources.geometry}
          material={resources.material}
          frustumCulled={false}
        />
      ))}
    </>
  );
}

/* ───────────────────────── camera rig ───────────────────────── */

interface RigProps {
  curve: THREE.CatmullRomCurve3;
  count: number;
  getProgress: () => number;
  timeRef: MutableRefObject<number>;
}

function Rig({ curve, count, getProgress, timeRef }: RigProps) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const size = useThree((state) => state.size);
  const pointer = useThree((state) => state.pointer);
  const parallax = useRef(new THREE.Vector2());
  const initialized = useRef(false);
  const appliedSize = useRef('');
  const center = useRef(new THREE.Vector3());
  const tangent = useRef(new THREE.Vector3());
  const lookTarget = useRef(new THREE.Vector3());

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, MAX_DELTA_S);
    const target = shapeProgress(getProgress(), count);
    timeRef.current = initialized.current
      ? THREE.MathUtils.damp(timeRef.current, target, TIME_DAMP, delta)
      : target;
    initialized.current = true;

    const key = `${size.width}x${size.height}`;
    if (appliedSize.current !== key) {
      appliedSize.current = key;
      camera.setViewOffset(size.width, size.height, -size.width * VIEW_SHIFT, 0, size.width, size.height);
    }

    const gaps = Math.max(1, count - 1);
    const u = THREE.MathUtils.clamp(timeRef.current / gaps, 0, 1);
    curve.getPoint(u, center.current);
    curve.getTangent(u, tangent.current);

    parallax.current.x = THREE.MathUtils.damp(parallax.current.x, pointer.x, CAMERA_DAMP, delta);
    parallax.current.y = THREE.MathUtils.damp(parallax.current.y, pointer.y, CAMERA_DAMP, delta);

    camera.position.set(
      center.current.x + parallax.current.x * CAMERA_POINTER_X,
      center.current.y + parallax.current.y * CAMERA_POINTER_Y,
      center.current.z + CAMERA_DISTANCE,
    );
    lookTarget.current.set(
      center.current.x + parallax.current.x * CAMERA_LOOK_POINTER_X,
      center.current.y,
      center.current.z,
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(lookTarget.current);
    const bank = THREE.MathUtils.clamp(tangent.current.x / (Math.abs(tangent.current.z) + TANGENT_EPSILON), -1, 1);
    camera.rotateZ(-bank * CAMERA_BANK * CARD_SPACING);
  });

  return null;
}

/* ───────────────────────── scene ───────────────────────── */

interface SceneProps {
  projects: readonly SceneProject[];
  getProgress: () => number;
  postFx: boolean;
}

function Scene({ projects, getProgress, postFx }: SceneProps) {
  const timeRef = useRef(0);
  const count = projects.length;

  const positions = useMemo(
    () =>
      projects.map(
        (_, i) =>
          new THREE.Vector3(PATH_X[i % PATH_X.length], PATH_Y[i % PATH_Y.length], -i * CARD_SPACING),
      ),
    [projects],
  );
  const curve = useMemo(
    () => new THREE.CatmullRomCurve3(positions, false, 'catmullrom', CATMULL_TENSION),
    [positions],
  );
  const shared = useMemo<SharedTextures>(
    () => ({ mask: createMaskTexture(), border: createBorderTexture(), glow: createGlowTexture() }),
    [],
  );
  useEffect(
    () => () => {
      shared.mask.dispose();
      shared.border.dispose();
      shared.glow.dispose();
    },
    [shared],
  );

  return (
    <>
      <color attach="background" args={[COLOR_BACKGROUND]} />
      <fog attach="fog" args={[COLOR_BACKGROUND, FOG_NEAR, FOG_FAR]} />
      <Rig curve={curve} count={count} getProgress={getProgress} timeRef={timeRef} />
      <Dust depth={Math.max(1, count - 1) * CARD_SPACING} />
      {count > 1 && <Gates curve={curve} gapCount={count - 1} />}
      {projects.map((project, index) => (
        <ProjectCard
          key={project.id}
          project={project}
          index={index}
          position={positions[index]}
          timeRef={timeRef}
          shared={shared}
        />
      ))}
      {postFx && (
        <EffectComposer multisampling={MSAA_SAMPLES}>
          <Bloom
            mipmapBlur
            intensity={BLOOM_INTENSITY}
            luminanceThreshold={BLOOM_THRESHOLD}
            luminanceSmoothing={BLOOM_SMOOTHING}
            radius={BLOOM_RADIUS}
          />
        </EffectComposer>
      )}
    </>
  );
}

/* ───────────────────────── safety net ───────────────────────── */

interface BoundaryProps {
  onFail: () => void;
  children: ReactNode;
}

class SceneErrorBoundary extends Component<BoundaryProps, { failed: boolean }> {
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

function isWebGlAvailable(): boolean {
  try {
    const probe = document.createElement('canvas');
    return Boolean(probe.getContext('webgl2') ?? probe.getContext('webgl'));
  } catch {
    return false;
  }
}

/* ───────────────────────── public component ───────────────────────── */

interface ProjectsSceneProps {
  projects: readonly SceneProject[];
  /** Render loop runs only while true (stage on screen). */
  active: boolean;
  /** Raw pinned-section scroll progress in [0, 1]. */
  getProgress: () => number;
  /** Called when WebGL is unavailable or the context is lost. */
  onUnavailable?: () => void;
  /** Called after the canvas is created so the parent can fade it in. */
  onReady?: () => void;
}

export default function ProjectsScene({
  projects,
  active,
  getProgress,
  onUnavailable,
  onReady,
}: ProjectsSceneProps) {
  const [webGlOk, setWebGlOk] = useState<boolean | null>(null);
  const [degraded, setDegraded] = useState(false);
  const pageVisible = usePageVisible();

  useEffect(() => {
    const available = isWebGlAvailable();
    setWebGlOk(available);
    if (!available) onUnavailable?.();
  }, [onUnavailable]);

  if (!webGlOk) return null;

  return (
    <SceneErrorBoundary onFail={() => onUnavailable?.()}>
      <Canvas
        flat
        dpr={degraded ? DPR_DEGRADED : DPR_RANGE}
        frameloop={active && pageVisible ? 'always' : 'never'}
        camera={{ fov: CAMERA_FOV, near: CAMERA_NEAR, far: CAMERA_FAR, position: [0, 0, CAMERA_DISTANCE] }}
        gl={{
          antialias: false,
          alpha: false,
          powerPreference: 'high-performance',
          stencil: false,
        }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (event) => {
            event.preventDefault();
            // a deliberate unmount (forceContextLoss on a detached canvas) is not a failure
            if (!gl.domElement.isConnected) return;
            onUnavailable?.();
          });
          onReady?.();
        }}
      >
        <PerformanceMonitor onDecline={() => setDegraded(true)} />
        <Scene projects={projects} getProgress={getProgress} postFx={!degraded} />
      </Canvas>
    </SceneErrorBoundary>
  );
}
