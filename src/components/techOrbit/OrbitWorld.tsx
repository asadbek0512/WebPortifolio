'use client';

import { useEffect, useMemo } from 'react';
import type { MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { SphereFilter } from '@/components/TechSphere';
import { createRig, pickTile, updateRings, updateTiles } from '@/components/techOrbit/orbitRig';
import { TECH_CATEGORIES } from '@/data/techStack';
import type { OrbitAtlas } from '@/lib/techOrbitAtlas';
import {
  ACTIVE_DAMP,
  CAMERA_DAMP,
  CAMERA_DISTANCE,
  CAMERA_HEIGHT,
  CAMERA_LOOK_Y,
  CAMERA_PARALLAX_X,
  CAMERA_PARALLAX_Y,
  COLOR_BACKGROUND,
  COLOR_LIME,
  DRAG_TILT_DAMP,
  DRAG_TILT_MAX,
  DRAG_TILT_PER_PX,
  DRAG_TURNS_PER_PX,
  FOCUS_CORE_BURST,
  FOG_END,
  FOG_START,
  HORIZONTAL_FILL,
  INERTIA_DAMP,
  LOGO_GAIN,
  MAX_ANISOTROPY,
  MAX_DELTA_S,
  MAX_SPIN_TURNS_S,
  MIN_ASPECT_SCALE,
  MOTION_DAMP,
  REFERENCE_ASPECT,
  RING_BASE_ALPHA,
  RING_CONFIGS,
  RING_PULSE_COUNT,
  RING_TUBE_RADIUS,
  RING_TUBE_SEGMENTS,
  RING_TUBE_SIDES,
  SPIN_SMOOTHING,
  TILE_CORNER_RADIUS,
  TILE_DEPTH,
  TILE_SEGMENTS,
  TILE_SIZE,
} from '@/lib/techOrbitConfig';
import type { HoverInfo, OrbitShared } from '@/lib/techOrbitConfig';
import { OrbitEllipse, RING_ORDER, TILES, TILE_INDEX_BY_KEY } from '@/lib/techOrbitLayout';
import { attachOrbitPointer, createOrbitPointer } from '@/lib/techOrbitPointer';
import {
  TILE_FRAGMENT,
  TILE_VERTEX,
  TUBE_FRAGMENT,
  TUBE_VERTEX,
} from '@/lib/techOrbitShaders';

const STATE_STRIDE = 4;
const STATE_LIGHT_PLATE = 3;
const CURSOR_GRAB = 'grab';
const CURSOR_GRABBING = 'grabbing';
const CURSOR_POINTER = 'pointer';
const CELL_STRIDE = 2;
const RIM_STRIDE = 3;
const ACTIVE_COLOR_RATE = 6;
const MIN_DELTA_S = 1e-3;
const HALF = 0.5;
const CORE_ORIGIN = new THREE.Vector3(0, 0, 0);
const FOG_RANGE = new THREE.Vector2(FOG_START, FOG_END);

export interface OrbitInputs {
  revealed: boolean;
  filter: SphereFilter;
  pinnedKey: string | null;
  onHover: (info: HoverInfo | null) => void;
  onPick: (key: string | null) => void;
}

interface OrbitWorldProps {
  atlas: OrbitAtlas;
  inputsRef: MutableRefObject<OrbitInputs>;
  shared: OrbitShared;
}

function createTileResources(atlas: OrbitAtlas, shared: OrbitShared) {
  const geometry = new RoundedBoxGeometry(TILE_SIZE, TILE_SIZE, TILE_DEPTH, TILE_SEGMENTS, TILE_CORNER_RADIUS);
  const cells = new Float32Array(TILES.length * CELL_STRIDE);
  const rims = new Float32Array(TILES.length * RIM_STRIDE);
  const states = new Float32Array(TILES.length * STATE_STRIDE);
  TILES.forEach((tile, index) => {
    const cell = atlas.cellByName.get(tile.entry.name);
    cells[index * CELL_STRIDE] = cell?.x ?? 0;
    cells[index * CELL_STRIDE + 1] = cell?.y ?? 0;
    rims[index * RIM_STRIDE] = tile.rim.r;
    rims[index * RIM_STRIDE + 1] = tile.rim.g;
    rims[index * RIM_STRIDE + 2] = tile.rim.b;
    states[index * STATE_STRIDE + STATE_LIGHT_PLATE] = tile.entry.plate === 'light' ? 1 : 0;
  });
  geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, CELL_STRIDE));
  geometry.setAttribute('aRim', new THREE.InstancedBufferAttribute(rims, RIM_STRIDE));
  const stateAttribute = new THREE.InstancedBufferAttribute(states, STATE_STRIDE);
  stateAttribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aState', stateAttribute);

  const material = new THREE.ShaderMaterial({
    vertexShader: TILE_VERTEX,
    fragmentShader: TILE_FRAGMENT,
    uniforms: {
      uAtlas: { value: atlas.texture },
      uCellSize: { value: atlas.cellSize },
      uBackground: { value: new THREE.Color(COLOR_BACKGROUND) },
      uCorePosition: { value: CORE_ORIGIN },
      uCoreTint: { value: shared.tint },
      uFog: { value: FOG_RANGE },
      uLogoGain: { value: LOGO_GAIN },
      uTileCorner: { value: TILE_CORNER_RADIUS / TILE_SIZE },
    },
  });

  const mesh = new THREE.InstancedMesh(geometry, material, TILES.length);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return { geometry, material, mesh, states, stateAttribute };
}

function createRingResources() {
  return RING_ORDER.map((category) => {
    const config = RING_CONFIGS[category];
    const curve = new OrbitEllipse(config.radiusX, config.radiusZ);
    const geometry = new THREE.TubeGeometry(curve, RING_TUBE_SEGMENTS, RING_TUBE_RADIUS, RING_TUBE_SIDES, true);
    const material = new THREE.ShaderMaterial({
      vertexShader: TUBE_VERTEX,
      fragmentShader: TUBE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(config.color) },
        uTime: { value: 0 },
        uDim: { value: 1 },
        uHighlight: { value: 0 },
        uPulseSpeed: { value: config.pulseSpeed },
        uPulseSeed: { value: config.pulseSeed },
        uPulseCount: { value: RING_PULSE_COUNT },
        uBaseAlpha: { value: RING_BASE_ALPHA },
        uFog: { value: FOG_RANGE },
      },
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return { geometry, material, mesh };
  });
}

export default function OrbitWorld({ atlas, inputsRef, shared }: OrbitWorldProps) {
  const gl = useThree((state) => state.gl);
  const rig = useMemo(createRig, []);
  const pointer = useMemo(createOrbitPointer, []);
  const tiles = useMemo(() => createTileResources(atlas, shared), [atlas, shared]);
  const rings = useMemo(createRingResources, []);
  const limeColor = useMemo(() => new THREE.Color(COLOR_LIME), []);

  useMemo(() => {
    atlas.texture.anisotropy = Math.min(MAX_ANISOTROPY, gl.capabilities.getMaxAnisotropy());
  }, [atlas, gl]);

  useEffect(() => attachOrbitPointer(gl.domElement, pointer), [gl, pointer]);

  useEffect(() => {
    const element = gl.domElement;
    return () => {
      element.style.cursor = '';
    };
  }, [gl]);

  useEffect(
    () => () => {
      tiles.mesh.dispose();
      tiles.geometry.dispose();
      tiles.material.dispose();
    },
    [tiles],
  );

  useEffect(
    () => () => {
      rings.forEach((ring) => {
        ring.geometry.dispose();
        ring.material.dispose();
      });
    },
    [rings],
  );

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, MAX_DELTA_S);
    const inputs = inputsRef.current;
    const camera = state.camera as THREE.PerspectiveCamera;
    const { width, height } = state.size;
    shared.time += delta;
    const time = shared.time;

    // filter change: the newly focused ring gets a spin kick and the core flashes
    const focusIndex = inputs.filter === 'all' ? -1 : TECH_CATEGORIES.indexOf(inputs.filter);
    if (focusIndex !== rig.focusIndex) {
      rig.focusIndex = focusIndex;
      if (focusIndex >= 0) {
        rig.rings[focusIndex].kick = 1;
        shared.burst = Math.max(shared.burst, FOCUS_CORE_BURST);
      }
    }

    if (rig.revealStart < 0 && inputs.revealed) {
      rig.revealStart = time;
      shared.burst = 1;
    }
    const sinceReveal = rig.revealStart < 0 ? -1 : time - rig.revealStart;

    const pinnedIndex = inputs.pinnedKey === null ? -1 : (TILE_INDEX_BY_KEY.get(inputs.pinnedKey) ?? -1);

    // pointer: click → pin, drag → spin, hover → pick
    if (pointer.clickPending) {
      pointer.clickPending = false;
      const clicked = pickTile(rig, pointer.clickX, pointer.clickY, focusIndex);
      inputs.onPick(clicked >= 0 ? TILES[clicked].entry.key : null);
    }

    const dragging = pointer.down && pointer.dragging;
    let hoverIndex = -1;
    if (pointer.inside && !dragging) hoverIndex = pickTile(rig, pointer.x, pointer.y, focusIndex);
    if (hoverIndex !== rig.hoverIndex) {
      rig.hoverIndex = hoverIndex;
      inputs.onHover(
        hoverIndex < 0
          ? null
          : { key: TILES[hoverIndex].entry.key, side: rig.pickX[hoverIndex] > width * HALF ? 'left' : 'right' },
      );
    }

    const cursor = dragging ? CURSOR_GRABBING : hoverIndex >= 0 ? CURSOR_POINTER : CURSOR_GRAB;
    if (cursor !== rig.cursor) {
      rig.cursor = cursor;
      gl.domElement.style.cursor = cursor;
    }

    let phaseShift = 0;
    if (dragging) {
      phaseShift = pointer.pendingDx * DRAG_TURNS_PER_PX;
      const measured = THREE.MathUtils.clamp(phaseShift / Math.max(delta, MIN_DELTA_S), -MAX_SPIN_TURNS_S, MAX_SPIN_TURNS_S);
      rig.spinVelocity = THREE.MathUtils.lerp(rig.spinVelocity, measured, SPIN_SMOOTHING);
      rig.dragTilt = THREE.MathUtils.clamp(
        rig.dragTilt + pointer.pendingDy * DRAG_TILT_PER_PX,
        -DRAG_TILT_MAX,
        DRAG_TILT_MAX,
      );
    } else {
      rig.spinVelocity = THREE.MathUtils.damp(rig.spinVelocity, 0, INERTIA_DAMP, delta);
      phaseShift = rig.spinVelocity * delta;
      rig.dragTilt = THREE.MathUtils.damp(rig.dragTilt, 0, DRAG_TILT_DAMP, delta);
    }
    pointer.pendingDx = 0;
    pointer.pendingDy = 0;

    const activeIndex = hoverIndex >= 0 ? hoverIndex : pinnedIndex;
    const holding = activeIndex >= 0 || dragging;
    rig.motion = THREE.MathUtils.damp(rig.motion, holding ? 0 : 1, MOTION_DAMP, delta);

    updateRings(rig, focusIndex, rig.motion, phaseShift, time, delta);

    // camera: pointer parallax and drag tilt around the core
    const parallaxX = pointer.inside ? pointer.ndcX : 0;
    const parallaxY = pointer.inside ? pointer.ndcY : 0;
    rig.cameraX = THREE.MathUtils.damp(rig.cameraX, parallaxX * CAMERA_PARALLAX_X, CAMERA_DAMP, delta);
    rig.cameraY = THREE.MathUtils.damp(rig.cameraY, parallaxY * CAMERA_PARALLAX_Y, CAMERA_DAMP, delta);
    camera.position.set(rig.cameraX, CAMERA_HEIGHT + rig.cameraY + rig.dragTilt, CAMERA_DISTANCE);
    camera.lookAt(0, CAMERA_LOOK_Y, 0);
    camera.updateMatrixWorld();

    // active tile: tint the core and drive the beam
    shared.activeAmount = THREE.MathUtils.damp(shared.activeAmount, activeIndex >= 0 ? 1 : 0, ACTIVE_DAMP, delta);
    if (activeIndex >= 0) {
      shared.activeColor.lerp(TILES[activeIndex].rim, 1 - Math.exp(-ACTIVE_COLOR_RATE * delta));
    }
    shared.tint.lerpColors(limeColor, shared.activeColor, shared.activeAmount);

    const aspectScale =
      THREE.MathUtils.clamp(width / height / REFERENCE_ASPECT, MIN_ASPECT_SCALE, 1) * HORIZONTAL_FILL;
    updateTiles(rig, {
      camera,
      mesh: tiles.mesh,
      states: tiles.states,
      time,
      delta,
      sinceReveal,
      aspectScale,
      width,
      height,
      activeIndex,
      pinnedIndex,
      focusIndex,
      activeAmount: shared.activeAmount,
      activePosition: shared.activePosition,
    });
    tiles.mesh.instanceMatrix.needsUpdate = true;
    tiles.stateAttribute.needsUpdate = true;

    rings.forEach((ring, index) => {
      const ringState = rig.rings[index];
      ring.mesh.position.set(0, ringState.offsetY, ringState.offsetZ);
      ring.mesh.quaternion.copy(ringState.quaternion);
      ring.mesh.scale.set(ringState.scale * aspectScale, ringState.scale, ringState.scale);
      const uniforms = ring.material.uniforms;
      uniforms.uTime.value = time;
      uniforms.uDim.value = ringState.dim;
      uniforms.uHighlight.value = ringState.highlight;
    });
  });

  return (
    <>
      <primitive object={tiles.mesh} />
      {rings.map((ring, index) => (
        <primitive key={RING_ORDER[index]} object={ring.mesh} />
      ))}
    </>
  );
}
