'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BEAM_FLOW_SPEED, BEAM_RADIUS, BEAM_SIDES, BEAM_START_INSET, CORE_RADIUS } from '@/lib/techOrbitConfig';
import type { OrbitShared } from '@/lib/techOrbitConfig';
import { BEAM_FRAGMENT, BEAM_VERTEX } from '@/lib/techOrbitShaders';

const BEAM_GAIN = 1.5;
const VISIBLE_AMOUNT = 0.01;
const MIN_LENGTH = 0.01;
const HALF = 0.5;
const AXIS = new THREE.Vector3(0, 1, 0);

interface OrbitBeamProps {
  shared: OrbitShared;
}

/** Energy line from the core to the hovered or pinned tile, tinted with that tile's brand colour. */
export default function OrbitBeam({ shared }: OrbitBeamProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const scratch = useMemo(() => ({ direction: new THREE.Vector3(), start: new THREE.Vector3() }), []);

  const resources = useMemo(() => {
    const geometry = new THREE.CylinderGeometry(BEAM_RADIUS, BEAM_RADIUS, 1, BEAM_SIDES, 1, true);
    const material = new THREE.ShaderMaterial({
      vertexShader: BEAM_VERTEX,
      fragmentShader: BEAM_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color() },
        uTime: { value: 0 },
        uAmount: { value: 0 },
        uFlowSpeed: { value: BEAM_FLOW_SPEED },
      },
    });
    return { geometry, material };
  }, []);

  useEffect(
    () => () => {
      resources.geometry.dispose();
      resources.material.dispose();
    },
    [resources],
  );

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const amount = shared.activeAmount;
    mesh.visible = amount > VISIBLE_AMOUNT;
    if (!mesh.visible) return;

    const { direction, start } = scratch;
    direction.copy(shared.activePosition);
    const distance = direction.length();
    if (distance < MIN_LENGTH) return;
    direction.divideScalar(distance);
    start.copy(direction).multiplyScalar(CORE_RADIUS * BEAM_START_INSET);
    const length = Math.max(distance - CORE_RADIUS * BEAM_START_INSET, MIN_LENGTH);

    mesh.position.copy(start).addScaledVector(direction, length * HALF);
    mesh.quaternion.setFromUnitVectors(AXIS, direction);
    mesh.scale.set(1, length, 1);

    const uniforms = resources.material.uniforms;
    uniforms.uTime.value = shared.time;
    uniforms.uAmount.value = amount;
    (uniforms.uColor.value as THREE.Color).copy(shared.activeColor).multiplyScalar(BEAM_GAIN);
  });

  return <mesh ref={meshRef} geometry={resources.geometry} material={resources.material} visible={false} frustumCulled={false} />;
}
