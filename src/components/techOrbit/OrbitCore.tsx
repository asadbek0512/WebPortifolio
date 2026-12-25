'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getGlowTexture } from '@/lib/glowTexture';
import { buildMonogramTexture } from '@/lib/techOrbitAtlas';
import {
  CORE_BREATH,
  CORE_BREATH_SPEED,
  CORE_BURST_DECAY,
  CORE_DETAIL,
  CORE_RADIUS,
  CORE_SPIN_X,
  CORE_SPIN_Y,
  HALO_FLARE_SCALE,
  HALO_OPACITY,
  HALO_SCALE,
  MAX_DELTA_S,
  MONOGRAM_OFFSET_Z,
  MONOGRAM_SCALE,
} from '@/lib/techOrbitConfig';
import type { OrbitShared } from '@/lib/techOrbitConfig';
import { CORE_FRAGMENT, CORE_VERTEX } from '@/lib/techOrbitShaders';

const BURST_BREATH = 0.1;
const CORE_TILT_RANGE = 0.4;
const HALO_BURST_GAIN = 0.9;
const HALO_BURST_GROWTH = 0.3;
const FLARE_OPACITY = 0.4;
const FLARE_BURST_GAIN = 1.2;
const MONOGRAM_BURST_GAIN = 0.35;
const HALO_TEXTURE_PX = 256;
const HALO_FALLOFF_STOPS = 24;
const HALO_FALLOFF_POWER = 3;

/** The shared glow sprite reads as a flat disc at this size; a cubic falloff fades out with no visible edge. */
function buildHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = HALO_TEXTURE_PX;
  canvas.height = HALO_TEXTURE_PX;
  const context = canvas.getContext('2d');
  if (context) {
    const center = HALO_TEXTURE_PX / 2;
    const gradient = context.createRadialGradient(center, center, 0, center, center, center);
    for (let stop = 0; stop <= HALO_FALLOFF_STOPS; stop += 1) {
      const offset = stop / HALO_FALLOFF_STOPS;
      gradient.addColorStop(offset, `rgba(255,255,255,${(1 - offset) ** HALO_FALLOFF_POWER})`);
    }
    context.fillStyle = gradient;
    context.fillRect(0, 0, HALO_TEXTURE_PX, HALO_TEXTURE_PX);
  }
  return new THREE.CanvasTexture(canvas);
}

interface OrbitCoreProps {
  shared: OrbitShared;
}

/** The living centre of the scene: faceted glass body, noise energy, halo and the "AK" mark. */
export default function OrbitCore({ shared }: OrbitCoreProps) {
  const bodyRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Sprite>(null);
  const flareRef = useRef<THREE.Sprite>(null);
  const monogramRef = useRef<THREE.Sprite>(null);

  const resources = useMemo(() => {
    const geometry = new THREE.IcosahedronGeometry(CORE_RADIUS, CORE_DETAIL);
    const material = new THREE.ShaderMaterial({
      vertexShader: CORE_VERTEX,
      fragmentShader: CORE_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uBurst: { value: 0 },
        uBreath: { value: 0 },
        uTint: { value: shared.tint },
      },
    });
    const glow = getGlowTexture();
    const haloTexture = buildHaloTexture();
    const haloMaterial = new THREE.SpriteMaterial({
      map: haloTexture,
      transparent: true,
      opacity: HALO_OPACITY,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const flareMaterial = new THREE.SpriteMaterial({
      map: glow,
      transparent: true,
      opacity: FLARE_OPACITY,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const monogramTexture = buildMonogramTexture();
    const monogramMaterial = new THREE.SpriteMaterial({ map: monogramTexture, transparent: true, depthWrite: false });
    return { geometry, material, haloTexture, haloMaterial, flareMaterial, monogramTexture, monogramMaterial };
  }, [shared]);

  useEffect(
    () => () => {
      resources.geometry.dispose();
      resources.material.dispose();
      resources.haloTexture.dispose();
      resources.haloMaterial.dispose();
      resources.flareMaterial.dispose();
      resources.monogramMaterial.dispose();
      resources.monogramTexture.dispose();
    },
    [resources],
  );

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, MAX_DELTA_S);
    const time = shared.time;
    const burst = shared.burst;

    const body = bodyRef.current;
    if (body) {
      body.rotation.y = time * CORE_SPIN_Y;
      body.rotation.x = Math.sin(time * CORE_SPIN_X * Math.PI) * CORE_TILT_RANGE;
    }
    const uniforms = resources.material.uniforms;
    uniforms.uTime.value = time;
    uniforms.uBurst.value = burst;
    uniforms.uBreath.value = Math.sin(time * CORE_BREATH_SPEED) * CORE_BREATH + burst * BURST_BREATH;

    resources.haloMaterial.color.copy(shared.tint);
    resources.flareMaterial.color.copy(shared.tint);
    const halo = haloRef.current;
    if (halo) {
      halo.scale.setScalar(HALO_SCALE * (1 + burst * HALO_BURST_GROWTH));
      resources.haloMaterial.opacity = HALO_OPACITY * (1 + burst * HALO_BURST_GAIN);
    }
    const flare = flareRef.current;
    if (flare) resources.flareMaterial.opacity = FLARE_OPACITY * (1 + burst * FLARE_BURST_GAIN);
    const monogram = monogramRef.current;
    if (monogram) monogram.scale.setScalar(MONOGRAM_SCALE * (1 + burst * MONOGRAM_BURST_GAIN));

    shared.burst = Math.max(0, burst - delta * CORE_BURST_DECAY);
  });

  return (
    <group>
      <mesh ref={bodyRef} geometry={resources.geometry} material={resources.material} />
      <sprite ref={haloRef} material={resources.haloMaterial} scale={HALO_SCALE} />
      <sprite ref={flareRef} material={resources.flareMaterial} scale={HALO_FLARE_SCALE} />
      <sprite
        ref={monogramRef}
        material={resources.monogramMaterial}
        position={[0, 0, CORE_RADIUS + MONOGRAM_OFFSET_Z]}
        scale={MONOGRAM_SCALE}
      />
    </group>
  );
}
