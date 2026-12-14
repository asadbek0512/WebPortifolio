'use client';

import { Component, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { usePageVisible } from '@/hooks/usePageVisible';
import HeroShapes from '@/components/HeroShapes';
import { isWebGlAvailable } from '@/lib/devicePerformance';
import { readTilt } from '@/lib/deviceTilt';
import type { MutableRefObject } from 'react';

/* ───────────────────────── constants ───────────────────────── */

/** Phones, small tablets and every touch-first device get the lighter, re-framed tier. */
const MOBILE_TIER_QUERY = '(max-width: 767px), (pointer: coarse)';
const DPR_DESKTOP: [number, number] = [1, 1.75];
const DPR_MOBILE: [number, number] = [1, 1.5];
const DPR_DEGRADED = 1;
const DPR_LITE: [number, number] = [1, 1];

const COLOR_LIME = '#C6FF3D';
const COLOR_TEAL = '#2DE0C4';
const COLOR_BACKGROUND = '#05070A';

const CAMERA_FOV = 48;
const CAMERA_BASE_Z = 8.5;
const CAMERA_PORTRAIT_Z_BOOST = 3.2;
const CAMERA_PORTRAIT_Z_BOOST_MOBILE = 0.9;
const CAMERA_SCROLL_Z = 4.5;
const CAMERA_SCROLL_Y = -1.4;
const CAMERA_DAMP = 2.6;
const ROTATION_DAMP = 2.2;
const ROTATION_MOUSE_Y = 0.22;
const ROTATION_MOUSE_X = 0.12;
const ROTATION_SCROLL_Z = 0.4;
const GROUP_BASE_TILT_Z = -0.12;
/** Portrait phones: ribbons run diagonally so more of each stream crosses the narrow screen. */
const GROUP_TILT_Z_PORTRAIT = -0.62;
const PORTRAIT_ASPECT = 1;
const MOUSE_PLANE_DEPTH_FACTOR = 0.9;
const MOUSE_LERP_RATE = 6;

const INTRO_DURATION_S = 3.2;
const MAX_DELTA_S = 0.05;

const RIBBONS_DESKTOP = 9;
const RIBBONS_MOBILE = 6;
const PARTICLES_PER_RIBBON_DESKTOP = 5600;
const PARTICLES_PER_RIBBON_MOBILE = 3000;
const DUST_DESKTOP = 520;
const DUST_MOBILE = 260;
/** Lite tier: ~1/4 of the phone particle budget (4 × 1100 + 80 ≈ 4.5k vs 18k). */
const RIBBONS_LITE = 4;
const PARTICLES_PER_RIBBON_LITE = 1100;
const DUST_LITE = 80;
const DUST_SPREAD_X = 22;
const DUST_SPREAD_Y = 11;
const DUST_SPREAD_Z = 9;

const POINT_SIZE_DESKTOP = 46;
const POINT_SIZE_MOBILE = 44;
/** Streams are packed into a shorter span on phones so (almost) every particle is on screen. */
const RIBBON_LENGTH_DESKTOP = 22;
const RIBBON_LENGTH_MOBILE = 12;
/** No bloom pass on phones, so particles are brightened instead. */
const ALPHA_BOOST_DESKTOP = 1;
const ALPHA_BOOST_MOBILE = 1.9;

/* touch: the finger acts like the desktop cursor; when idle a soft virtual pointer drifts */
const IDLE_AFTER_MS = 1800;
const IDLE_DRIFT_X = 0.6;
const IDLE_DRIFT_Y = 0.32;
const IDLE_DRIFT_SPEED_X = 0.42;
const IDLE_DRIFT_SPEED_Y = 0.31;
const IDLE_DRIFT_PHASE_Y = 1.3;
const IDLE_DRIFT_LERP = 1.6;

const DUST_SIZE_FACTOR = 0.55;

/* gyroscope: tilting the phone steers the same virtual pointer the finger / idle drift use */
const GYRO_GAIN_X = 0.95;
const GYRO_GAIN_Y = 0.7;
const GYRO_DAMP = 4.2;

const BLOOM_INTENSITY = 1.15;
const BLOOM_THRESHOLD = 0.12;
const BLOOM_SMOOTHING = 0.5;
const BLOOM_RADIUS = 0.82;
const VIGNETTE_OFFSET = 0.28;
const VIGNETTE_DARKNESS = 0.78;

const SEED_VALUE = 0x5eed;
const RNG_SHIFT_A = 15;
const RNG_SHIFT_B = 7;
const RNG_SHIFT_C = 14;
const RNG_INCREMENT = 0x6d2b79f5;
const UINT32_RANGE = 4294967296;

/* ───────────────────────── shaders ───────────────────────── */

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  uniform float uIntro;
  uniform float uPixelRatio;
  uniform float uSize;
  uniform vec2 uMouse;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uIsDust;
  uniform float uLength;
  uniform float uAlphaBoost;

  attribute float aT;
  attribute float aRibbon;
  attribute vec4 aSeed;

  varying vec3 vColor;
  varying float vAlpha;

  const float PI = 3.14159265;
  const float TAU = 6.2831853;
  const float FLOW_SPEED = 0.018;
  const float FLOW_SPEED_SPREAD = 0.014;
  const float STACK_HEIGHT = 3.2;
  const float MOUSE_RADIUS_SQ = 0.32;
  const float MOUSE_PUSH = 1.05;

  vec3 ribbonCenter(float x, float r, float t) {
    float phase = r * TAU;
    float stack = (r - 0.5) * STACK_HEIGHT * (0.75 + 0.25 * sin(x * 0.12 + t * 0.2));
    float y = stack
      + sin(x * 0.34 + t * 0.5 + phase) * 1.15
      + sin(x * 0.85 - t * 0.38 + phase * 2.0) * 0.26;
    float z = cos(x * 0.27 + t * 0.42 + phase * 1.7) * 1.7 + (r - 0.5) * 2.4;
    return vec3(x, y, z);
  }

  void main() {
    float r = aRibbon;
    float speed = FLOW_SPEED + fract(r * 7.13) * FLOW_SPEED_SPREAD;
    float s = fract(aT + uTime * speed);
    float x = (s - 0.5) * uLength;

    vec3 center = ribbonCenter(x, r, uTime);

    // twisting band cross-section
    float theta = x * 0.42 + uTime * 0.55 + r * TAU;
    vec3 across = vec3(0.0, cos(theta), sin(theta));
    float width = (0.42 + 0.34 * sin(x * 0.21 + r * TAU)) * (1.0 + uProgress * 1.6);
    float taper = smoothstep(0.0, 0.14, s) * smoothstep(1.0, 0.86, s);
    float lateral = (aSeed.x * 2.0 - 1.0);
    vec3 pos = center + across * lateral * width * (0.35 + 0.65 * taper) * uIntro;
    pos.z += (aSeed.y - 0.5) * 0.22;

    if (uIsDust > 0.5) {
      pos = vec3(
        (aSeed.x - 0.5) * ${DUST_SPREAD_X.toFixed(1)},
        (aSeed.y - 0.5) * ${DUST_SPREAD_Y.toFixed(1)} + sin(uTime * 0.15 + aT * TAU) * 0.35,
        (aSeed.z - 0.5) * ${DUST_SPREAD_Z.toFixed(1)}
      );
      taper = 1.0;
    }

    // cursor repulsion + lift
    vec2 toMouse = pos.xy - uMouse;
    float distSq = dot(toMouse, toMouse);
    float force = exp(-distSq * MOUSE_RADIUS_SQ);
    pos.xy += normalize(toMouse + vec2(0.0001)) * force * MOUSE_PUSH;
    pos.z += force * 0.9;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    float sizeJitter = 0.45 + aSeed.w * 0.95;
    float dustScale = uIsDust > 0.5 ? 0.55 : 1.0;
    gl_PointSize = uSize * sizeJitter * dustScale * uPixelRatio * (1.0 / -mv.z) * (1.0 + force * 0.9);

    // lime -> teal gradient along the flow, with hot white core near ribbon spine
    float mixAmt = smoothstep(0.5, 1.0, s + (r - 0.5) * 0.5 + sin(uTime * 0.12) * 0.06);
    vec3 col = mix(uColorA, uColorB, mixAmt);
    float core = 1.0 - smoothstep(0.0, 0.35, abs(lateral));
    col += vec3(0.32) * core * core;
    col *= 0.55 + aSeed.z * 0.85;
    col += uColorA * force * 0.9;
    vColor = col;

    float scrollFade = 1.0 - uProgress * 0.9;
    float baseAlpha = uIsDust > 0.5 ? 0.35 : 0.5;
    vAlpha = taper * uIntro * (0.35 + 0.65 * aSeed.z) * scrollFade * baseAlpha * uAlphaBoost;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c) * 2.0;
    float falloff = pow(clamp(1.0 - d, 0.0, 1.0), 2.2);
    if (falloff < 0.002) discard;
    gl_FragColor = vec4(vColor, falloff * vAlpha);
    #include <colorspace_fragment>
  }
`;

/* ───────────────────────── helpers ───────────────────────── */

function createRng(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + RNG_INCREMENT) | 0;
    let t = Math.imul(state ^ (state >>> RNG_SHIFT_A), 1 | state);
    t = (t + Math.imul(t ^ (t >>> RNG_SHIFT_B), 61 | t)) ^ t;
    return ((t ^ (t >>> RNG_SHIFT_C)) >>> 0) / UINT32_RANGE;
  };
}

interface ParticleBuffers {
  position: Float32Array;
  aT: Float32Array;
  aRibbon: Float32Array;
  aSeed: Float32Array;
}

function buildRibbonBuffers(ribbons: number, perRibbon: number): ParticleBuffers {
  const count = ribbons * perRibbon;
  const rng = createRng(SEED_VALUE);
  const buffers: ParticleBuffers = {
    position: new Float32Array(count * 3),
    aT: new Float32Array(count),
    aRibbon: new Float32Array(count),
    aSeed: new Float32Array(count * 4),
  };
  for (let r = 0; r < ribbons; r += 1) {
    const ribbonValue = ribbons > 1 ? r / (ribbons - 1) : 0.5;
    for (let i = 0; i < perRibbon; i += 1) {
      const index = r * perRibbon + i;
      buffers.aT[index] = rng();
      buffers.aRibbon[index] = ribbonValue;
      buffers.aSeed[index * 4] = rng();
      buffers.aSeed[index * 4 + 1] = rng();
      buffers.aSeed[index * 4 + 2] = rng();
      buffers.aSeed[index * 4 + 3] = rng();
    }
  }
  return buffers;
}

interface ParticleLayerProps {
  buffers: ParticleBuffers;
  uniforms: Record<string, THREE.IUniform>;
}

function ParticleLayer({ buffers, uniforms }: ParticleLayerProps) {
  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[buffers.position, 3]} />
        <bufferAttribute attach="attributes-aT" args={[buffers.aT, 1]} />
        <bufferAttribute attach="attributes-aRibbon" args={[buffers.aRibbon, 1]} />
        <bufferAttribute attach="attributes-aSeed" args={[buffers.aSeed, 4]} />
      </bufferGeometry>
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        depthTest={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

/* ───────────────────────── scene ───────────────────────── */

interface SceneProps {
  isMobile: boolean;
  postFx: boolean;
  lite: boolean;
  degraded: boolean;
}

interface RibbonsProps {
  isMobile: boolean;
  lite: boolean;
  pointerRef: MutableRefObject<THREE.Vector2>;
  touchingRef: MutableRefObject<boolean>;
}

function Ribbons({ isMobile, lite, pointerRef, touchingRef }: RibbonsProps) {
  const groupRef = useRef<THREE.Group>(null);
  const mouseNdc = pointerRef;
  const mouseWorld = useRef(new THREE.Vector2(0, 0));
  const { camera, size, gl } = useThree();

  const ribbonCount = lite ? RIBBONS_LITE : isMobile ? RIBBONS_MOBILE : RIBBONS_DESKTOP;
  const perRibbon = lite
    ? PARTICLES_PER_RIBBON_LITE
    : isMobile
      ? PARTICLES_PER_RIBBON_MOBILE
      : PARTICLES_PER_RIBBON_DESKTOP;
  const dustCount = lite ? DUST_LITE : isMobile ? DUST_MOBILE : DUST_DESKTOP;
  const ribbonBuffers = useMemo(() => buildRibbonBuffers(ribbonCount, perRibbon), [ribbonCount, perRibbon]);
  const dustBuffers = useMemo(() => buildRibbonBuffers(1, dustCount), [dustCount]);

  const baseSize = isMobile ? POINT_SIZE_MOBILE : POINT_SIZE_DESKTOP;

  const sharedUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uIntro: { value: 0 },
      uPixelRatio: { value: 1 },
      uSize: { value: baseSize },
      uLength: { value: isMobile ? RIBBON_LENGTH_MOBILE : RIBBON_LENGTH_DESKTOP },
      uAlphaBoost: { value: isMobile ? ALPHA_BOOST_MOBILE : ALPHA_BOOST_DESKTOP },
      uMouse: { value: new THREE.Vector2(100, 100) },
      uColorA: { value: new THREE.Color(COLOR_LIME) },
      uColorB: { value: new THREE.Color(COLOR_TEAL) },
    }),
    [baseSize, isMobile],
  );
  const ribbonUniforms = useMemo(
    () => ({ ...sharedUniforms, uIsDust: { value: 0 } }),
    [sharedUniforms],
  );
  const dustUniforms = useMemo(
    () => ({
      ...sharedUniforms,
      uSize: { value: baseSize * DUST_SIZE_FACTOR },
      uIsDust: { value: 1 },
    }),
    [sharedUniforms, baseSize],
  );

  const lastInteractionMs = useRef(0);
  const touching = touchingRef;

  useEffect(() => {
    const setFromPoint = (clientX: number, clientY: number): void => {
      mouseNdc.current.set(
        (clientX / window.innerWidth) * 2 - 1,
        -((clientY / window.innerHeight) * 2 - 1),
      );
      lastInteractionMs.current = performance.now();
    };
    const onPointerMove = (event: PointerEvent): void => {
      if (event.pointerType === 'touch') return; // touch is handled below (keeps firing while the page scrolls)
      setFromPoint(event.clientX, event.clientY);
    };
    const onTouch = (event: TouchEvent): void => {
      const touch = event.touches[0];
      if (!touch) return;
      touching.current = true;
      setFromPoint(touch.clientX, touch.clientY);
    };
    const onTouchEnd = (): void => {
      touching.current = false;
      lastInteractionMs.current = performance.now();
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchstart', onTouch, { passive: true });
    window.addEventListener('touchmove', onTouch, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchstart', onTouch);
      window.removeEventListener('touchmove', onTouch);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [mouseNdc, touching]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, MAX_DELTA_S);
    const elapsed = state.clock.elapsedTime;
    const scrollProgress = THREE.MathUtils.clamp(
      window.scrollY / Math.max(window.innerHeight, 1),
      0,
      1,
    );
    const aspect = size.width / Math.max(size.height, 1);
    const isPortrait = aspect < PORTRAIT_ASPECT;
    const portraitBoost = isPortrait
      ? (PORTRAIT_ASPECT - aspect) * (isMobile ? CAMERA_PORTRAIT_Z_BOOST_MOBILE : CAMERA_PORTRAIT_Z_BOOST)
      : 0;

    // phones: the gyroscope (when granted) steers the virtual pointer; otherwise it drifts on its own after a pause
    const tilt = readTilt();
    const gyroDriving = isMobile && !lite && tilt.active && !touching.current;
    if (gyroDriving) {
      mouseNdc.current.x = THREE.MathUtils.damp(mouseNdc.current.x, tilt.x * GYRO_GAIN_X, GYRO_DAMP, delta);
      mouseNdc.current.y = THREE.MathUtils.damp(mouseNdc.current.y, -tilt.y * GYRO_GAIN_Y, GYRO_DAMP, delta);
      lastInteractionMs.current = performance.now();
    }
    if (isMobile && !touching.current && performance.now() - lastInteractionMs.current > IDLE_AFTER_MS) {
      const driftX = Math.sin(elapsed * IDLE_DRIFT_SPEED_X) * IDLE_DRIFT_X;
      const driftY = Math.sin(elapsed * IDLE_DRIFT_SPEED_Y + IDLE_DRIFT_PHASE_Y) * IDLE_DRIFT_Y;
      mouseNdc.current.x = THREE.MathUtils.damp(mouseNdc.current.x, driftX, IDLE_DRIFT_LERP, delta);
      mouseNdc.current.y = THREE.MathUtils.damp(mouseNdc.current.y, driftY, IDLE_DRIFT_LERP, delta);
    }

    const uniformSets = [ribbonUniforms, dustUniforms];
    const introProgress = THREE.MathUtils.clamp(elapsed / INTRO_DURATION_S, 0, 1);
    const introEased = 1 - Math.pow(1 - introProgress, 3);
    const pixelRatio = gl.getPixelRatio();
    for (const uniforms of uniformSets) {
      uniforms.uTime.value = elapsed;
      uniforms.uProgress.value = THREE.MathUtils.damp(
        uniforms.uProgress.value,
        scrollProgress,
        CAMERA_DAMP,
        delta,
      );
      uniforms.uIntro.value = introEased;
      uniforms.uPixelRatio.value = pixelRatio;
    }

    // camera: scroll-linked dolly
    const perspective = camera as THREE.PerspectiveCamera;
    const targetZ = CAMERA_BASE_Z + portraitBoost + scrollProgress * CAMERA_SCROLL_Z;
    const targetY = scrollProgress * CAMERA_SCROLL_Y;
    camera.position.z = THREE.MathUtils.damp(camera.position.z, targetZ, CAMERA_DAMP, delta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY, CAMERA_DAMP, delta);
    camera.lookAt(0, targetY * 0.5, 0);

    // mouse -> world plane at z ≈ 0
    const halfHeight =
      Math.tan(THREE.MathUtils.degToRad(perspective.fov) / 2) * camera.position.z;
    const halfWidth = halfHeight * aspect;
    mouseWorld.current.set(
      mouseNdc.current.x * halfWidth * MOUSE_PLANE_DEPTH_FACTOR,
      mouseNdc.current.y * halfHeight * MOUSE_PLANE_DEPTH_FACTOR + camera.position.y,
    );
    for (const uniforms of uniformSets) {
      (uniforms.uMouse.value as THREE.Vector2).lerp(mouseWorld.current, 1 - Math.exp(-MOUSE_LERP_RATE * delta));
    }

    // parallax rotation
    const group = groupRef.current;
    if (group) {
      group.rotation.y = THREE.MathUtils.damp(
        group.rotation.y,
        mouseNdc.current.x * ROTATION_MOUSE_Y,
        ROTATION_DAMP,
        delta,
      );
      group.rotation.x = THREE.MathUtils.damp(
        group.rotation.x,
        -mouseNdc.current.y * ROTATION_MOUSE_X,
        ROTATION_DAMP,
        delta,
      );
      group.rotation.z = THREE.MathUtils.damp(
        group.rotation.z,
        (isMobile && isPortrait ? GROUP_TILT_Z_PORTRAIT : GROUP_BASE_TILT_Z) + scrollProgress * ROTATION_SCROLL_Z,
        ROTATION_DAMP,
        delta,
      );
    }
  });

  return (
    <group ref={groupRef}>
      <ParticleLayer buffers={ribbonBuffers} uniforms={ribbonUniforms} />
      <ParticleLayer buffers={dustBuffers} uniforms={dustUniforms} />
    </group>
  );
}

function Scene({ isMobile, postFx, lite, degraded }: SceneProps) {
  const pointerRef = useRef(new THREE.Vector2(0, 0));
  const touchingRef = useRef(false);
  return (
    <>
      <color attach="background" args={[COLOR_BACKGROUND]} />
      <Ribbons isMobile={isMobile} lite={lite} pointerRef={pointerRef} touchingRef={touchingRef} />
      {isMobile && !lite && (
        <HeroShapes pointerRef={pointerRef} touchingRef={touchingRef} lite={degraded} />
      )}
      {postFx && (
        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            intensity={BLOOM_INTENSITY}
            luminanceThreshold={BLOOM_THRESHOLD}
            luminanceSmoothing={BLOOM_SMOOTHING}
            radius={BLOOM_RADIUS}
          />
          <Vignette eskil={false} offset={VIGNETTE_OFFSET} darkness={VIGNETTE_DARKNESS} />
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

/* ───────────────────────── public component ───────────────────────── */

interface RibbonSceneProps {
  /** Lite tier: ~1/4 particles, dpr 1, no bloom / extra shapes / gyro. */
  lite?: boolean;
  /** Called when WebGL is unavailable or the context is lost. */
  onUnavailable?: () => void;
  /** Called after the first frame renders, so the parent can fade the canvas in. */
  onReady?: () => void;
}

export default function RibbonScene({ lite = false, onUnavailable, onReady }: RibbonSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isMobile, setIsMobile] = useState<boolean | null>(null);
  const [isActive, setIsActive] = useState(true);
  const pageVisible = usePageVisible();
  const [dprDegraded, setDprDegraded] = useState(false);

  useEffect(() => {
    if (!isWebGlAvailable()) {
      onUnavailable?.();
      return;
    }
    setIsMobile(window.matchMedia(MOBILE_TIER_QUERY).matches);
  }, [onUnavailable]);

  // pause rendering while the hero is off-screen
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      setIsActive(entry.isIntersecting);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const mobile = isMobile === true;
  const dpr: [number, number] = lite
    ? DPR_LITE
    : dprDegraded
    ? [DPR_DEGRADED, DPR_DEGRADED]
    : mobile
      ? DPR_MOBILE
      : DPR_DESKTOP;

  return (
    <div ref={containerRef} className="absolute inset-0" aria-hidden="true">
      {isMobile !== null && (
        <SceneErrorBoundary onFail={() => onUnavailable?.()}>
          <Canvas
            flat
            dpr={dpr}
            frameloop={isActive && pageVisible ? 'always' : 'never'}
            camera={{ fov: CAMERA_FOV, position: [0, 0, CAMERA_BASE_Z], near: 0.1, far: 80 }}
            gl={{
              antialias: false,
              alpha: false,
              powerPreference: lite ? 'default' : 'high-performance',
              stencil: false,
              depth: false,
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
            <PerformanceMonitor onDecline={() => setDprDegraded(true)} />
            <Scene isMobile={mobile} postFx={!mobile && !lite} lite={lite} degraded={dprDegraded} />
          </Canvas>
        </SceneErrorBoundary>
      )}
    </div>
  );
}
