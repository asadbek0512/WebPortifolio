'use client';

import { Component, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { Html, PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { TECH_CATEGORIES, TECH_ENTRIES, TECH_STACK, getMonogram, makeEntry } from '@/data/techStack';
import type { TechCategory, TechEntry } from '@/data/techStack';
import { usePageVisible } from '@/hooks/usePageVisible';

/* ───────────────────────── constants ───────────────────────── */

const COLOR_LIME = '#C6FF3D';
const COLOR_BACKGROUND = '#05070A';
const COLOR_BODY = '#131c26';
const COLOR_BODY_ACTIVE = '#1d2b12';
const COLOR_CAP_BASE = '#0a1017';
const COLOR_SLAB = '#080c11';

const DPR_RANGE: [number, number] = [1, 1.75];
const DPR_DEGRADED = 1;
const MSAA_SAMPLES = 4;
const MAX_DELTA_S = 0.05;

// camera (isometric-ish orthographic)
const CAMERA_POSITION: [number, number, number] = [18, 17, 18];
const CAMERA_TARGET_Y = 0.4;
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 200;
const WORLD_WIDTH = 24.5;
const WORLD_HEIGHT = 12.5;

// layout (island centres are given in screen-right `r` / toward-camera `d` units)
const TILE_PITCH = 1.12;
const BLOCK_SIZE = 0.92;
const BLOCK_HEIGHT = 0.5;
const CAP_INSET = 0.96;
const CAP_LIFT = 0.004;
const ISLAND_PADDING = 0.9;
const SLAB_HEIGHT = 0.14;
const SLAB_EDGE_OPACITY = 0.28;
const ISLAND_COLUMNS: Record<TechCategory, number> = { frontend: 5, backend: 5, devops: 3 };
const ISLAND_CENTERS: Record<TechCategory, readonly [number, number]> = {
  frontend: [-7.2, -3.1],
  backend: [1.4, 0.2],
  devops: [8.6, 3.4],
};
const SQRT_HALF = Math.SQRT1_2;

// motion
const FLOAT_AMPLITUDE = 0.07;
const FLOAT_SPEED = 0.9;
const FLOAT_PHASE_STEP = 0.7;
const HOVER_LIFT = 0.38;
const GLOW_DAMP = 9;
const REVEAL_DAMP = 3.4;
const REVEAL_STAGGER = 0.62;
const REVEAL_SPAN = 0.38;
const REVEAL_DROP = 5.5;
const REVEAL_MIN_SCALE = 0.001;
const SWAY_SCROLL_YAW = 0.34;
const SWAY_POINTER_YAW = 0.1;
const SWAY_POINTER_PITCH = 0.04;
const SWAY_DAMP = 2.4;

// tooltip
const TOOLTIP_RAISE = 0.9;

// glyph atlas
const ATLAS_COLUMNS = 8;
const ATLAS_CELL_PX = 128;
const ATLAS_FONT_PX = 46;
const ATLAS_ANISOTROPY = 4;
const ATLAS_LOGO_SCALE = 0.62;
const ATLAS_PLATE_SCALE = 0.82;
const ATLAS_PLATE_RADIUS_RATIO = 0.22;
const ATLAS_PLATE_COLOR = '#F2F5F0';
const ATLAS_MONOGRAM_COLOR = '#C6FF3D';
const ATLAS_FONT = `700 ${ATLAS_FONT_PX}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;

// post fx
const BLOOM_INTENSITY = 1.05;
const BLOOM_THRESHOLD = 0.62;
const BLOOM_SMOOTHING = 0.3;
const BLOOM_RADIUS = 0.7;

const NO_HOVER = -1;

/* ───────────────────────── layout data ───────────────────────── */

interface Slot {
  entry: TechEntry;
  x: number;
  z: number;
  atlasIndex: number;
}

interface IslandInfo {
  category: TechCategory;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  count: number;
}

function toWorld(r: number, d: number): [number, number] {
  return [(r + d) * SQRT_HALF, (d - r) * SQRT_HALF];
}

const UNIQUE_NAMES: readonly string[] = Array.from(new Set(TECH_ENTRIES.map((entry) => entry.name)));

function buildLayout(): { slots: Slot[]; islands: IslandInfo[] } {
  const slots: Slot[] = [];
  const islands: IslandInfo[] = [];
  for (const category of TECH_CATEGORIES) {
    const names = TECH_STACK[category];
    const columns = ISLAND_COLUMNS[category];
    const rows = Math.ceil(names.length / columns);
    const [centerR, centerD] = ISLAND_CENTERS[category];
    const [centerX, centerZ] = toWorld(centerR, centerD);
    names.forEach((name, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      slots.push({
        entry: makeEntry(category, name),
        x: centerX + (column - (columns - 1) / 2) * TILE_PITCH,
        z: centerZ + (row - (rows - 1) / 2) * TILE_PITCH,
        atlasIndex: UNIQUE_NAMES.indexOf(name),
      });
    });
    islands.push({
      category,
      centerX,
      centerZ,
      width: columns * TILE_PITCH + ISLAND_PADDING,
      depth: rows * TILE_PITCH + ISLAND_PADDING,
      count: names.length,
    });
  }
  return { slots, islands };
}

const LAYOUT = buildLayout();

/* ───────────────────────── glyph atlas ───────────────────────── */

const UNIQUE_ENTRIES: readonly TechEntry[] = UNIQUE_NAMES.map(
  (name) => TECH_ENTRIES.find((entry) => entry.name === name) ?? TECH_ENTRIES[0],
);

const logoCache = new Map<string, Promise<HTMLImageElement | null>>();

/** Loads an SVG logo once; resolves to `null` when it cannot be decoded (monogram stays). */
function loadLogo(src: string): Promise<HTMLImageElement | null> {
  const cached = logoCache.get(src);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image.naturalWidth > 0 ? image : null);
    image.onerror = () => resolve(null);
    image.src = src;
  });
  logoCache.set(src, promise);
  return promise;
}

function cellOrigin(index: number): [number, number] {
  return [(index % ATLAS_COLUMNS) * ATLAS_CELL_PX, Math.floor(index / ATLAS_COLUMNS) * ATLAS_CELL_PX];
}

function drawMonogram(context: CanvasRenderingContext2D, index: number, name: string): void {
  const [x, y] = cellOrigin(index);
  context.clearRect(x, y, ATLAS_CELL_PX, ATLAS_CELL_PX);
  context.fillStyle = ATLAS_MONOGRAM_COLOR;
  context.font = ATLAS_FONT;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(getMonogram(name), x + ATLAS_CELL_PX / 2, y + ATLAS_CELL_PX / 2, ATLAS_CELL_PX * CAP_INSET);
}

function drawLogo(
  context: CanvasRenderingContext2D,
  index: number,
  image: HTMLImageElement,
  plate: TechEntry['plate'],
): void {
  const [x, y] = cellOrigin(index);
  const center = ATLAS_CELL_PX / 2;
  context.clearRect(x, y, ATLAS_CELL_PX, ATLAS_CELL_PX);
  if (plate === 'light') {
    const plateSize = ATLAS_CELL_PX * ATLAS_PLATE_SCALE;
    context.fillStyle = ATLAS_PLATE_COLOR;
    context.beginPath();
    context.roundRect(
      x + center - plateSize / 2,
      y + center - plateSize / 2,
      plateSize,
      plateSize,
      plateSize * ATLAS_PLATE_RADIUS_RATIO,
    );
    context.fill();
  }
  const size = ATLAS_CELL_PX * (plate === 'light' ? ATLAS_LOGO_SCALE * ATLAS_PLATE_SCALE : ATLAS_LOGO_SCALE);
  context.drawImage(image, x + center - size / 2, y + center - size / 2, size, size);
}

/**
 * Colour atlas: one cell per technology. Starts with monograms, then swaps in each brand logo
 * as its SVG finishes loading (a failed logo keeps its monogram).
 */
function createGlyphAtlas(): THREE.CanvasTexture {
  const rows = Math.ceil(UNIQUE_NAMES.length / ATLAS_COLUMNS);
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLUMNS * ATLAS_CELL_PX;
  canvas.height = rows * ATLAS_CELL_PX;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = ATLAS_ANISOTROPY;
  texture.colorSpace = THREE.NoColorSpace;
  texture.premultiplyAlpha = true;
  if (!context) return texture;

  let disposed = false;
  texture.addEventListener('dispose', () => {
    disposed = true;
  });
  UNIQUE_ENTRIES.forEach((entry, index) => drawMonogram(context, index, entry.name));
  texture.needsUpdate = true;

  UNIQUE_ENTRIES.forEach((entry, index) => {
    void loadLogo(entry.icon).then((image) => {
      if (!image || disposed) return;
      drawLogo(context, index, image, entry.plate);
      texture.needsUpdate = true;
    });
  });
  return texture;
}

/* ───────────────────────── shaders ───────────────────────── */

const capVertexShader = /* glsl */ `
  attribute float aGlow;
  attribute vec2 aCell;
  varying vec2 vUv;
  varying vec2 vCell;
  varying float vGlow;

  void main() {
    vUv = uv;
    vCell = aCell;
    vGlow = aGlow;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

const capFragmentShader = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec2 uGrid;
  uniform vec3 uLime;
  uniform vec3 uBase;
  varying vec2 vUv;
  varying vec2 vCell;
  varying float vGlow;

  void main() {
    vec4 logo = texture2D(uAtlas, (vCell + vUv) / uGrid);
    vec2 edgeDist = min(vUv, 1.0 - vUv);
    float edge = 1.0 - smoothstep(0.0, 0.045, min(edgeDist.x, edgeDist.y));
    vec3 color = uBase;
    color += uLime * 0.07 * (0.4 + vGlow);
    color += uLime * edge * (0.38 + vGlow * 1.6);
    // atlas is premultiplied: cut a hole for the logo, then add its colours on top
    color = color * (1.0 - logo.a) + logo.rgb * (0.86 + vGlow * 0.5);
    gl_FragColor = vec4(color, 1.0);
  }
`;

/* ───────────────────────── scene pieces ───────────────────────── */

interface BlocksProps {
  getScrollProgress: () => number;
  categoryLabels: Record<TechCategory, string>;
  rootRef: RefObject<THREE.Group>;
}

interface HoverState {
  slotIndex: number;
}

function Blocks({ getScrollProgress, categoryLabels, rootRef }: BlocksProps) {
  const { slots } = LAYOUT;
  const count = slots.length;
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const capRef = useRef<THREE.InstancedMesh>(null);
  const tooltipRef = useRef<THREE.Group>(null);
  const hoveredIndex = useRef(NO_HOVER);
  const [hover, setHover] = useState<HoverState | null>(null);
  const gl = useThree((state) => state.gl);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorScratch = useMemo(() => new THREE.Color(), []);
  const bodyColor = useMemo(() => new THREE.Color(COLOR_BODY), []);
  const bodyActiveColor = useMemo(() => new THREE.Color(COLOR_BODY_ACTIVE), []);
  const glow = useMemo(() => new Float32Array(count), [count]);
  const reveal = useMemo(() => new Float32Array(count), [count]);

  const resources = useMemo(() => {
    const atlas = createGlyphAtlas();
    const glowAttribute = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    glowAttribute.setUsage(THREE.DynamicDrawUsage);
    const cellAttribute = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
    const rows = Math.ceil(UNIQUE_NAMES.length / ATLAS_COLUMNS);
    slots.forEach((slot, index) => {
      const column = slot.atlasIndex % ATLAS_COLUMNS;
      const row = Math.floor(slot.atlasIndex / ATLAS_COLUMNS);
      // canvas rows run top→bottom, texture v runs bottom→top
      cellAttribute.setXY(index, column, rows - 1 - row);
    });
    const capGeometry = new THREE.PlaneGeometry(BLOCK_SIZE * CAP_INSET, BLOCK_SIZE * CAP_INSET);
    capGeometry.setAttribute('aGlow', glowAttribute);
    capGeometry.setAttribute('aCell', cellAttribute);
    const capMaterial = new THREE.ShaderMaterial({
      vertexShader: capVertexShader,
      fragmentShader: capFragmentShader,
      uniforms: {
        uAtlas: { value: atlas },
        uGrid: { value: new THREE.Vector2(ATLAS_COLUMNS, rows) },
        uLime: { value: new THREE.Color(COLOR_LIME) },
        uBase: { value: new THREE.Color(COLOR_CAP_BASE) },
      },
    });
    const bodyGeometry = new THREE.BoxGeometry(BLOCK_SIZE, BLOCK_HEIGHT, BLOCK_SIZE);
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      metalness: 0.35,
      roughness: 0.5,
    });
    return { atlas, glowAttribute, capGeometry, capMaterial, bodyGeometry, bodyMaterial };
  }, [count, slots]);

  // dispose everything we created imperatively when the scene unmounts
  useEffect(() => {
    return () => {
      resources.atlas.dispose();
      resources.capGeometry.dispose();
      resources.capMaterial.dispose();
      resources.bodyGeometry.dispose();
      resources.bodyMaterial.dispose();
    };
  }, [resources]);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    const cap = capRef.current;
    if (!body || !cap) return;
    for (let index = 0; index < count; index += 1) {
      body.setColorAt(index, bodyColor);
    }
    // instance matrices move every frame; keep a generous static bound so raycasting never culls
    const bound = new THREE.Sphere(new THREE.Vector3(0, 0, 0), WORLD_WIDTH);
    body.boundingSphere = bound;
    cap.boundingSphere = bound;
  }, [count, bodyColor]);

  useEffect(() => {
    return () => {
      gl.domElement.style.cursor = '';
    };
  }, [gl]);

  useFrame((state, rawDelta) => {
    const body = bodyRef.current;
    const cap = capRef.current;
    if (!body || !cap) return;
    const delta = Math.min(rawDelta, MAX_DELTA_S);
    const elapsed = state.clock.elapsedTime;
    const progress = THREE.MathUtils.clamp(getScrollProgress(), 0, 1);
    const hovered = hoveredIndex.current;
    const hoveredName = hovered === NO_HOVER ? null : slots[hovered].entry.name;
    const capMatrixOffset = BLOCK_HEIGHT + CAP_LIFT;

    for (let index = 0; index < count; index += 1) {
      const slot = slots[index];
      const targetReveal = THREE.MathUtils.smoothstep(
        progress,
        (index / count) * REVEAL_STAGGER,
        (index / count) * REVEAL_STAGGER + REVEAL_SPAN,
      );
      reveal[index] = THREE.MathUtils.damp(reveal[index], targetReveal, REVEAL_DAMP, delta);
      const targetGlow = hoveredName !== null && slot.entry.name === hoveredName ? 1 : 0;
      glow[index] = THREE.MathUtils.damp(glow[index], targetGlow, GLOW_DAMP, delta);

      const scale = Math.max(reveal[index], REVEAL_MIN_SCALE);
      const float = Math.sin(elapsed * FLOAT_SPEED + index * FLOAT_PHASE_STEP) * FLOAT_AMPLITUDE;
      const lift = float + glow[index] * HOVER_LIFT - (1 - reveal[index]) * REVEAL_DROP;

      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(scale);
      dummy.position.set(slot.x, lift + (BLOCK_HEIGHT / 2) * scale, slot.z);
      dummy.updateMatrix();
      body.setMatrixAt(index, dummy.matrix);

      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.position.set(slot.x, lift + capMatrixOffset * scale, slot.z);
      dummy.updateMatrix();
      cap.setMatrixAt(index, dummy.matrix);

      body.setColorAt(index, colorScratch.copy(bodyColor).lerp(bodyActiveColor, glow[index]));
      resources.glowAttribute.setX(index, glow[index]);

      if (index === hovered && tooltipRef.current) {
        tooltipRef.current.position.set(slot.x, lift + capMatrixOffset + TOOLTIP_RAISE, slot.z);
      }
    }

    body.instanceMatrix.needsUpdate = true;
    cap.instanceMatrix.needsUpdate = true;
    if (body.instanceColor) body.instanceColor.needsUpdate = true;
    resources.glowAttribute.needsUpdate = true;
  });

  const setHovered = (index: number): void => {
    if (hoveredIndex.current === index) return;
    hoveredIndex.current = index;
    gl.domElement.style.cursor = index === NO_HOVER ? '' : 'pointer';
    setHover(index === NO_HOVER ? null : { slotIndex: index });
  };

  const handlePointerMove = (event: ThreeEvent<PointerEvent>): void => {
    event.stopPropagation();
    if (event.instanceId !== undefined) setHovered(event.instanceId);
  };

  const hoveredSlot = hover ? slots[hover.slotIndex] : null;

  return (
    <group ref={rootRef}>
      <instancedMesh
        ref={bodyRef}
        args={[resources.bodyGeometry, resources.bodyMaterial, count]}
        onPointerMove={handlePointerMove}
        onPointerOut={() => setHovered(NO_HOVER)}
      />
      <instancedMesh
        ref={capRef}
        args={[resources.capGeometry, resources.capMaterial, count]}
        raycast={() => undefined}
        frustumCulled={false}
      />

      <Islands />

      {LAYOUT.islands.map((island) => (
        <group
          key={island.category}
          position={[island.centerX + island.width / 2 + 0.2, 0, island.centerZ + island.depth / 2 + 0.2]}
        >
          <Html center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
            <div className="glass flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-ink/80">
              {categoryLabels[island.category]}
              <span className="text-accent">{island.count}</span>
            </div>
          </Html>
        </group>
      ))}

      <group ref={tooltipRef}>
        {hoveredSlot && (
          <Html center zIndexRange={[30, 10]} style={{ pointerEvents: 'none' }}>
            <div className="glass-strong flex -translate-y-1 items-center gap-2.5 whitespace-nowrap rounded-full px-4 py-2 shadow-accent-glow">
              <span className="h-2 w-2 rounded-full bg-accent" />
              <span className="text-[14px] font-semibold text-ink">{hoveredSlot.entry.name}</span>
              <span className="text-[11px] uppercase tracking-[0.18em] text-ink/50">
                {categoryLabels[hoveredSlot.entry.category]}
              </span>
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}

function Islands() {
  const resources = useMemo(() => {
    const slabMaterial = new THREE.MeshStandardMaterial({
      color: COLOR_SLAB,
      metalness: 0.5,
      roughness: 0.6,
    });
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: COLOR_LIME,
      transparent: true,
      opacity: SLAB_EDGE_OPACITY,
    });
    const items = LAYOUT.islands.map((island) => {
      const geometry = new THREE.BoxGeometry(island.width, SLAB_HEIGHT, island.depth);
      return { island, geometry, edges: new THREE.EdgesGeometry(geometry) };
    });
    return { slabMaterial, edgeMaterial, items };
  }, []);

  useEffect(() => {
    return () => {
      resources.slabMaterial.dispose();
      resources.edgeMaterial.dispose();
      resources.items.forEach((item) => {
        item.geometry.dispose();
        item.edges.dispose();
      });
    };
  }, [resources]);

  return (
    <>
      {resources.items.map(({ island, geometry, edges }) => (
        <group key={island.category} position={[island.centerX, -SLAB_HEIGHT / 2, island.centerZ]}>
          <mesh geometry={geometry} material={resources.slabMaterial} />
          <lineSegments geometry={edges} material={resources.edgeMaterial} />
        </group>
      ))}
    </>
  );
}

interface RigProps {
  getScrollProgress: () => number;
  groupRef: RefObject<THREE.Group>;
}

function Rig({ getScrollProgress, groupRef }: RigProps) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const pointer = useThree((state) => state.pointer);

  useLayoutEffect(() => {
    const ortho = camera as THREE.OrthographicCamera;
    ortho.zoom = Math.min(size.width / WORLD_WIDTH, size.height / WORLD_HEIGHT);
    ortho.lookAt(0, CAMERA_TARGET_Y, 0);
    ortho.updateProjectionMatrix();
  }, [camera, size]);

  useFrame((_, rawDelta) => {
    const group = groupRef.current;
    if (!group) return;
    const delta = Math.min(rawDelta, MAX_DELTA_S);
    const progress = THREE.MathUtils.clamp(getScrollProgress(), 0, 1);
    group.rotation.y = THREE.MathUtils.damp(
      group.rotation.y,
      (1 - progress) * -SWAY_SCROLL_YAW + pointer.x * SWAY_POINTER_YAW,
      SWAY_DAMP,
      delta,
    );
    group.rotation.x = THREE.MathUtils.damp(
      group.rotation.x,
      -pointer.y * SWAY_POINTER_PITCH,
      SWAY_DAMP,
      delta,
    );
  });

  return null;
}

interface SceneProps {
  getScrollProgress: () => number;
  categoryLabels: Record<TechCategory, string>;
  postFx: boolean;
}

function Scene({ getScrollProgress, categoryLabels, postFx }: SceneProps) {
  const groupRef = useRef<THREE.Group>(null);
  return (
    <>
      <color attach="background" args={[COLOR_BACKGROUND]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[8, 14, 6]} intensity={1.5} color="#dfe9ff" />
      <pointLight position={[0, 6, 0]} intensity={14} distance={30} color={COLOR_LIME} />
      <Rig getScrollProgress={getScrollProgress} groupRef={groupRef} />
      <Blocks getScrollProgress={getScrollProgress} categoryLabels={categoryLabels} rootRef={groupRef} />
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

interface TechSceneProps {
  /** Render loop runs only while true (section near the viewport). */
  active: boolean;
  /** Section scroll progress in [0, 1]; drives the reveal and the camera sway. */
  getScrollProgress: () => number;
  categoryLabels: Record<TechCategory, string>;
  /** Called when WebGL is unavailable or the context is lost. */
  onUnavailable?: () => void;
  /** Called after the canvas is created so the parent can fade it in. */
  onReady?: () => void;
}

export default function TechScene({
  active,
  getScrollProgress,
  categoryLabels,
  onUnavailable,
  onReady,
}: TechSceneProps) {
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
        orthographic
        dpr={degraded ? DPR_DEGRADED : DPR_RANGE}
        frameloop={active && pageVisible ? 'always' : 'never'}
        camera={{ position: CAMERA_POSITION, near: CAMERA_NEAR, far: CAMERA_FAR, zoom: 1 }}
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
        <Scene getScrollProgress={getScrollProgress} categoryLabels={categoryLabels} postFx={!degraded} />
      </Canvas>
    </SceneErrorBoundary>
  );
}
