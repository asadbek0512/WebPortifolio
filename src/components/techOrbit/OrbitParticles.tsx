'use client';

import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  COLOR_LIME,
  COLOR_TEAL,
  PARTICLE_BOKEH_SHARE,
  PARTICLE_COUNT,
  PARTICLE_DEPTH_MAX,
  PARTICLE_DEPTH_MIN,
  PARTICLE_SIZE_SCALE,
  PARTICLE_SPREAD_X,
  PARTICLE_SPREAD_Y,
} from '@/lib/techOrbitConfig';
import type { OrbitShared } from '@/lib/techOrbitConfig';
import { PARTICLE_FRAGMENT, PARTICLE_VERTEX } from '@/lib/techOrbitShaders';

const POSITION_STRIDE = 3;
const SEED_STRIDE = 4;
const SIZE_MIN = 0.7;
const SIZE_RANGE = 1.5;
const BOKEH_SIZE_MIN = 6;
const BOKEH_SIZE_RANGE = 8;
const DRIFT_MIN = 0.12;
const DRIFT_RANGE = 0.5;
const TINT_TEAL_SHARE = 0.3;
const COLOR_GAIN = 0.8;

interface OrbitParticlesProps {
  shared: OrbitShared;
}

/** Star dust spread through the whole depth of the stage; motion and twinkle live in the vertex shader. */
export default function OrbitParticles({ shared }: OrbitParticlesProps) {
  const resources = useMemo(() => {
    const positions = new Float32Array(PARTICLE_COUNT * POSITION_STRIDE);
    const seeds = new Float32Array(PARTICLE_COUNT * SEED_STRIDE);
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const bokeh = Math.random() < PARTICLE_BOKEH_SHARE;
      positions[index * POSITION_STRIDE] = (Math.random() * 2 - 1) * PARTICLE_SPREAD_X;
      positions[index * POSITION_STRIDE + 1] = (Math.random() * 2 - 1) * PARTICLE_SPREAD_Y;
      positions[index * POSITION_STRIDE + 2] = THREE.MathUtils.lerp(PARTICLE_DEPTH_MIN, PARTICLE_DEPTH_MAX, Math.random());
      seeds[index * SEED_STRIDE] = bokeh ? BOKEH_SIZE_MIN + Math.random() * BOKEH_SIZE_RANGE : SIZE_MIN + Math.random() * SIZE_RANGE;
      seeds[index * SEED_STRIDE + 1] = Math.random();
      seeds[index * SEED_STRIDE + 2] = DRIFT_MIN + Math.random() * DRIFT_RANGE;
      seeds[index * SEED_STRIDE + 3] = Math.random() < TINT_TEAL_SHARE ? 1 : 0;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, POSITION_STRIDE));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, SEED_STRIDE));
    const material = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX,
      fragmentShader: PARTICLE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uSizeScale: { value: PARTICLE_SIZE_SCALE },
        uColorA: { value: new THREE.Color(COLOR_LIME).multiplyScalar(COLOR_GAIN) },
        uColorB: { value: new THREE.Color(COLOR_TEAL).multiplyScalar(COLOR_GAIN) },
      },
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    return { geometry, material, points };
  }, []);

  useEffect(
    () => () => {
      resources.geometry.dispose();
      resources.material.dispose();
    },
    [resources],
  );

  useFrame((state) => {
    resources.material.uniforms.uTime.value = shared.time;
    resources.material.uniforms.uPixelRatio.value = state.viewport.dpr;
  });

  return <primitive object={resources.points} />;
}
