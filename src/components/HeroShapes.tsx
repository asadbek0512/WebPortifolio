'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { readTilt } from '@/lib/deviceTilt';
import { getGlowTexture } from '@/lib/glowTexture';

/* ───────────────────────── constants ───────────────────────── */

const COLOR_LIME = '#C6FF3D';
const COLOR_TEAL = '#2DE0C4';

const MAIN_RADIUS = 0.95;
const MAIN_DETAIL = 1;
const MAIN_POSITION: readonly [number, number, number] = [0.5, 2.2, -0.6];
const MAIN_SPIN_Y = 0.16;
const MAIN_SPIN_X = 0.09;
const MAIN_TOUCH_SPIN = 1.4;

const KNOT_RADIUS = 0.34;
const KNOT_TUBE = 0.1;
const KNOT_SEGMENTS = 72;
const KNOT_RADIAL = 9;
const KNOT_POSITION: readonly [number, number, number] = [-1.3, 1.85, 0.9];
const KNOT_SPIN_Y = -0.42;
const KNOT_SPIN_X = 0.27;

const SHARD_RADIUS = 0.26;
const SHARD_POSITION: readonly [number, number, number] = [-0.55, 2.75, 0.4];
const SHARD_SPIN = 0.5;

const HALO_SCALE = 5.4;
const HALO_OPACITY = 0.3;
const WIRE_OPACITY = 0.62;
const GLASS_GAIN = 1.5;

const PARALLAX_ROT_Y = 0.55;
const PARALLAX_ROT_X = 0.36;
const PARALLAX_SHIFT_X = 0.7;
const PARALLAX_SHIFT_Y = 0.4;
const PARALLAX_DAMP = 3.2;
const FLOAT_AMPLITUDE = 0.12;
const FLOAT_SPEED = 0.55;
const INTRO_START_S = 0.5;
const INTRO_DURATION_S = 2.2;
const SCROLL_FADE_SPAN = 0.8;

const NEAR_DUST_COUNT = 70;
const NEAR_DUST_COUNT_LITE = 28;
const NEAR_DUST_SPREAD_X = 7;
const NEAR_DUST_SPREAD_Y = 12;
const NEAR_DUST_Z_MIN = 2.2;
const NEAR_DUST_Z_RANGE = 3;
const NEAR_DUST_SIZE = 0.2;
const NEAR_DUST_OPACITY = 0.55;
const NEAR_DUST_PARALLAX = 1.6;
const NEAR_DUST_DRIFT = 0.12;

const INTRO_SCALE_MIN = 0.25;
const MAX_DELTA_S = 0.05;
const SPIN_BOOST_DAMP = 3;
const HALO_PULSE_SPEED = 0.8;
const HALO_PULSE_AMOUNT = 0.06;
const KNOT_FLOAT_FACTOR = 1.3;
const SHARD_ROLL_FACTOR = 0.6;
const DUST_BOB_AMPLITUDE = 0.5;

const SEED = 0x7ab3;
const SEED_MULTIPLIER = 16807;
const SEED_MODULUS = 2147483647;

/* ───────────────────────── shaders / helpers ───────────────────────── */

const glassVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const glassFragment = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uFade;
  uniform float uGain;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    float facing = abs(dot(normalize(vNormal), normalize(vView)));
    float rim = pow(1.0 - facing, 2.1);
    vec3 col = mix(uColorA, uColorB, smoothstep(0.1, 0.95, rim + (1.0 - facing) * 0.25));
    float alpha = (rim * 0.95 + 0.045) * uFade;
    gl_FragColor = vec4(col * (0.35 + rim * uGain), alpha);
  }
`;

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * SEED_MULTIPLIER) % SEED_MODULUS;
    return state / SEED_MODULUS;
  };
}

function makeGlassMaterial(colorA: string, colorB: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: glassVertex,
    fragmentShader: glassFragment,
    uniforms: {
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uFade: { value: 0 },
      uGain: { value: GLASS_GAIN },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/* ───────────────────────── component ───────────────────────── */

interface HeroShapesProps {
  /** Shared pointer / gyro NDC from the ribbon scene (drives extra spin + parallax). */
  pointerRef: MutableRefObject<THREE.Vector2>;
  touchingRef: MutableRefObject<boolean>;
  /** Low-end / degraded: skip the secondary shapes and most dust. */
  lite: boolean;
}

/**
 * Floating lime glass shapes behind the headline: a wireframe+fresnel polyhedron, a torus knot and a
 * shard, plus a near-field dust layer that parallaxes harder than the ribbons (depth cue).
 * Additive blending only, so it needs no depth buffer and no post-processing.
 */
export default function HeroShapes({ pointerRef, touchingRef, lite }: HeroShapesProps) {
  const rootRef = useRef<THREE.Group>(null);
  const mainRef = useRef<THREE.Group>(null);
  const knotRef = useRef<THREE.Mesh>(null);
  const shardRef = useRef<THREE.Mesh>(null);
  const nearDustRef = useRef<THREE.Points>(null);
  const haloRef = useRef<THREE.Sprite>(null);
  const spinBoost = useRef(0);
  const { size } = useThree();

  const resources = useMemo(() => {
    const mainGeometry = new THREE.IcosahedronGeometry(MAIN_RADIUS, MAIN_DETAIL);
    const edges = new THREE.EdgesGeometry(mainGeometry);
    const mainGlass = makeGlassMaterial(COLOR_LIME, COLOR_TEAL);
    const knotGlass = makeGlassMaterial(COLOR_TEAL, COLOR_LIME);
    const shardGlass = makeGlassMaterial(COLOR_LIME, '#FFFFFF');
    const wire = new THREE.LineBasicMaterial({
      color: COLOR_LIME,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const knotGeometry = new THREE.TorusKnotGeometry(KNOT_RADIUS, KNOT_TUBE, KNOT_SEGMENTS, KNOT_RADIAL, 2, 3);
    const shardGeometry = new THREE.OctahedronGeometry(SHARD_RADIUS, 0);

    const dustCount = lite ? NEAR_DUST_COUNT_LITE : NEAR_DUST_COUNT;
    const random = seededRandom(SEED);
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i += 1) {
      dustPositions[i * 3] = (random() - 0.5) * NEAR_DUST_SPREAD_X;
      dustPositions[i * 3 + 1] = (random() - 0.5) * NEAR_DUST_SPREAD_Y;
      dustPositions[i * 3 + 2] = NEAR_DUST_Z_MIN + random() * NEAR_DUST_Z_RANGE;
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMaterial = new THREE.PointsMaterial({
      size: NEAR_DUST_SIZE,
      map: getGlowTexture(),
      color: COLOR_LIME,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      sizeAttenuation: true,
    });
    const haloMaterial = new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color: COLOR_LIME,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    return {
      mainGeometry,
      edges,
      mainGlass,
      knotGlass,
      shardGlass,
      wire,
      knotGeometry,
      shardGeometry,
      dustGeometry,
      dustMaterial,
      haloMaterial,
    };
  }, [lite]);

  useEffect(
    () => () => {
      Object.values(resources).forEach((resource) => resource.dispose());
    },
    [resources],
  );

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, MAX_DELTA_S);
    const elapsed = state.clock.elapsedTime;
    const intro = THREE.MathUtils.clamp((elapsed - INTRO_START_S) / INTRO_DURATION_S, 0, 1);
    const introEased = 1 - Math.pow(1 - intro, 3);
    const scrollProgress = THREE.MathUtils.clamp(window.scrollY / Math.max(size.height, 1), 0, 1);
    const fade = introEased * (1 - THREE.MathUtils.clamp(scrollProgress / SCROLL_FADE_SPAN, 0, 1));

    const pointer = pointerRef.current;
    const tilt = readTilt();
    const parallaxX = tilt.active ? tilt.x : pointer.x;
    const parallaxY = tilt.active ? -tilt.y : pointer.y;

    spinBoost.current = THREE.MathUtils.damp(spinBoost.current, touchingRef.current ? MAIN_TOUCH_SPIN : 0, SPIN_BOOST_DAMP, delta);
    const spin = 1 + spinBoost.current;

    const root = rootRef.current;
    if (root) {
      root.rotation.y = THREE.MathUtils.damp(root.rotation.y, parallaxX * PARALLAX_ROT_Y, PARALLAX_DAMP, delta);
      root.rotation.x = THREE.MathUtils.damp(root.rotation.x, -parallaxY * PARALLAX_ROT_X, PARALLAX_DAMP, delta);
      root.position.x = THREE.MathUtils.damp(root.position.x, parallaxX * PARALLAX_SHIFT_X, PARALLAX_DAMP, delta);
      root.position.y = THREE.MathUtils.damp(root.position.y, parallaxY * PARALLAX_SHIFT_Y, PARALLAX_DAMP, delta);
      root.scale.setScalar(INTRO_SCALE_MIN + introEased * (1 - INTRO_SCALE_MIN));
    }

    const main = mainRef.current;
    if (main) {
      main.rotation.y += delta * MAIN_SPIN_Y * spin;
      main.rotation.x += delta * MAIN_SPIN_X * spin;
      main.position.y = MAIN_POSITION[1] + Math.sin(elapsed * FLOAT_SPEED) * FLOAT_AMPLITUDE;
    }
    const knot = knotRef.current;
    if (knot) {
      knot.rotation.y += delta * KNOT_SPIN_Y * spin;
      knot.rotation.x += delta * KNOT_SPIN_X * spin;
      knot.position.y = KNOT_POSITION[1] + Math.cos(elapsed * FLOAT_SPEED * KNOT_FLOAT_FACTOR) * FLOAT_AMPLITUDE;
    }
    const shard = shardRef.current;
    if (shard) {
      shard.rotation.y += delta * SHARD_SPIN * spin;
      shard.rotation.z += delta * SHARD_SPIN * SHARD_ROLL_FACTOR * spin;
    }

    resources.mainGlass.uniforms.uFade.value = fade;
    resources.knotGlass.uniforms.uFade.value = fade;
    resources.shardGlass.uniforms.uFade.value = fade;
    resources.wire.opacity = WIRE_OPACITY * fade;
    resources.dustMaterial.opacity = NEAR_DUST_OPACITY * fade;
    resources.haloMaterial.opacity = HALO_OPACITY * fade;

    // near-field dust: strongest parallax + slow vertical drift
    const dust = nearDustRef.current;
    if (dust) {
      dust.position.x = THREE.MathUtils.damp(dust.position.x, parallaxX * NEAR_DUST_PARALLAX, PARALLAX_DAMP, delta);
      dust.position.y = Math.sin(elapsed * NEAR_DUST_DRIFT) * DUST_BOB_AMPLITUDE + parallaxY * NEAR_DUST_PARALLAX * DUST_BOB_AMPLITUDE;
    }
    const halo = haloRef.current;
    if (halo) halo.scale.setScalar(HALO_SCALE * (1 + Math.sin(elapsed * HALO_PULSE_SPEED) * HALO_PULSE_AMOUNT));
  });

  return (
    <>
      <group ref={rootRef}>
        <group ref={mainRef} position={[MAIN_POSITION[0], MAIN_POSITION[1], MAIN_POSITION[2]]}>
          <sprite ref={haloRef} material={resources.haloMaterial} />
          <mesh geometry={resources.mainGeometry} material={resources.mainGlass} />
          <lineSegments geometry={resources.edges} material={resources.wire} />
        </group>
        {!lite && (
          <>
            <mesh
              ref={knotRef}
              geometry={resources.knotGeometry}
              material={resources.knotGlass}
              position={[KNOT_POSITION[0], KNOT_POSITION[1], KNOT_POSITION[2]]}
            />
            <mesh
              ref={shardRef}
              geometry={resources.shardGeometry}
              material={resources.shardGlass}
              position={[SHARD_POSITION[0], SHARD_POSITION[1], SHARD_POSITION[2]]}
            />
          </>
        )}
      </group>
      <points ref={nearDustRef} geometry={resources.dustGeometry} material={resources.dustMaterial} frustumCulled={false} />
    </>
  );
}
