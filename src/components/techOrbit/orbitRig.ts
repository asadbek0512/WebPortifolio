import * as THREE from 'three';
import {
  APPEAR_DURATION_S,
  APPEAR_FLIP_RAD,
  APPEAR_OVERSHOOT,
  BACK_DAMP,
  BACK_DIM,
  BACK_OFFSET_Y,
  BACK_OFFSET_Z,
  BACK_SCALE,
  BACK_TILT_X,
  CAMERA_FOV,
  DEPTH_FAR,
  DEPTH_NEAR,
  FOCUS_DAMP,
  FOCUS_OFFSET_Y,
  FOCUS_OFFSET_Z,
  FOCUS_SPEED_BOOST,
  FOCUS_TILT_Z,
  HOVER_DAMP,
  HOVER_DEPTH,
  HOVER_FORWARD,
  HOVER_GROW,
  LANE_HEIGHT,
  LANE_RADIAL,
  OTHER_DIM,
  PICK_MIN_APPEAR,
  PICK_PADDING,
  PIN_DAMP,
  REAR_SHRINK,
  RING_CONFIGS,
  RING_KICK_DECAY,
  RING_KICK_TURNS_S,
  TILE_PITCH_PER_UNIT,
  TILE_ROLL_WOBBLE,
  TILE_SCALE_PER_RING_SCALE,
  TILE_SIZE,
  TILE_WOBBLE_SPEED,
  TILE_YAW_PER_UNIT,
  TILT_WOBBLE,
  TILT_WOBBLE_SPEED,
  YAW_WOBBLE,
  YAW_WOBBLE_SPEED,
} from '@/lib/techOrbitConfig';
import {
  RING_ORDER,
  TILES,
  angleAtFraction,
  buildArcTable,
  easeOutBack,
  easeOutCubic,
} from '@/lib/techOrbitLayout';

const HALF = 0.5;
const MIN_TILE_SCALE = 1e-4;
const RING_PHASE_OFFSET = 0.31;
const WOBBLE_PHASE_X = 2.1;
const WOBBLE_PHASE_Y = 1.7;
const ROLL_WOBBLE_RATIO = 0.8;
const TILE_WOBBLE_PHASE = 1.3;
const APPEAR_SCALE_SPEED = 1.6;
const HIGHLIGHT_DAMP = 5;
const HALF_FOV_TAN = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV * HALF));

export interface RingState {
  scale: number;
  tiltX: number;
  tiltZ: number;
  offsetY: number;
  offsetZ: number;
  dim: number;
  highlight: number;
  phase: number;
  kick: number;
  tileScale: number;
  quaternion: THREE.Quaternion;
}

/** Everything the frame loop mutates, allocated once. */
export interface OrbitRig {
  rings: RingState[];
  arcTables: Float32Array[];
  hover: Float32Array;
  pin: Float32Array;
  appear: Float32Array;
  pickX: Float32Array;
  pickY: Float32Array;
  pickR: Float32Array;
  pickDepth: Float32Array;
  motion: number;
  spinVelocity: number;
  dragTilt: number;
  cameraX: number;
  cameraY: number;
  revealStart: number;
  hoverIndex: number;
  focusIndex: number;
  cursor: string;
  position: THREE.Vector3;
  towardCamera: THREE.Vector3;
  projected: THREE.Vector3;
  euler: THREE.Euler;
  tilt: THREE.Quaternion;
  orientation: THREE.Quaternion;
  scaleVector: THREE.Vector3;
  matrix: THREE.Matrix4;
}

export function createRig(): OrbitRig {
  const count = TILES.length;
  return {
    rings: RING_ORDER.map((category, index) => ({
      scale: 1,
      tiltX: RING_CONFIGS[category].tiltX,
      tiltZ: RING_CONFIGS[category].tiltZ,
      offsetY: 0,
      offsetZ: 0,
      dim: 1,
      highlight: 0,
      phase: index * RING_PHASE_OFFSET,
      kick: 0,
      tileScale: 1,
      quaternion: new THREE.Quaternion(),
    })),
    arcTables: RING_ORDER.map((category) => buildArcTable(RING_CONFIGS[category].radiusX, RING_CONFIGS[category].radiusZ)),
    hover: new Float32Array(count),
    pin: new Float32Array(count),
    appear: new Float32Array(count),
    pickX: new Float32Array(count),
    pickY: new Float32Array(count),
    pickR: new Float32Array(count),
    pickDepth: new Float32Array(count),
    motion: 1,
    spinVelocity: 0,
    dragTilt: 0,
    cameraX: 0,
    cameraY: 0,
    revealStart: -1,
    hoverIndex: -1,
    focusIndex: -1,
    cursor: '',
    position: new THREE.Vector3(),
    towardCamera: new THREE.Vector3(),
    projected: new THREE.Vector3(),
    euler: new THREE.Euler(),
    tilt: new THREE.Quaternion(),
    orientation: new THREE.Quaternion(),
    scaleVector: new THREE.Vector3(),
    matrix: new THREE.Matrix4(),
  };
}

/** Eases every ring towards its idle pose, or towards "front and centre" / "pushed back" when a filter is on. */
export function updateRings(rig: OrbitRig, focusIndex: number, motion: number, phaseShift: number, time: number, delta: number): void {
  const anyFocus = focusIndex >= 0;
  RING_ORDER.forEach((category, index) => {
    const config = RING_CONFIGS[category];
    const ring = rig.rings[index];
    const focused = focusIndex === index;
    const rate = focused ? FOCUS_DAMP : BACK_DAMP;

    const targetScale = !anyFocus ? 1 : focused ? config.focusScale : BACK_SCALE;
    const targetTiltX = !anyFocus ? config.tiltX : focused ? config.focusTiltX : BACK_TILT_X;
    const targetTiltZ = focused ? FOCUS_TILT_Z : config.tiltZ;
    const targetOffsetY = focused ? FOCUS_OFFSET_Y : anyFocus ? BACK_OFFSET_Y : 0;
    const targetOffsetZ = focused ? FOCUS_OFFSET_Z : anyFocus ? BACK_OFFSET_Z : 0;
    const targetDim = anyFocus && !focused ? BACK_DIM : 1;

    ring.scale = THREE.MathUtils.damp(ring.scale, targetScale, rate, delta);
    ring.tiltX = THREE.MathUtils.damp(ring.tiltX, targetTiltX, rate, delta);
    ring.tiltZ = THREE.MathUtils.damp(ring.tiltZ, targetTiltZ, rate, delta);
    ring.offsetY = THREE.MathUtils.damp(ring.offsetY, targetOffsetY, rate, delta);
    ring.offsetZ = THREE.MathUtils.damp(ring.offsetZ, targetOffsetZ, rate, delta);
    ring.dim = THREE.MathUtils.damp(ring.dim, targetDim, rate, delta);
    ring.highlight = THREE.MathUtils.damp(ring.highlight, focused ? 1 : 0, HIGHLIGHT_DAMP, delta);
    ring.tileScale = 1 + (ring.scale - 1) * TILE_SCALE_PER_RING_SCALE;

    const boost = focused ? FOCUS_SPEED_BOOST : 1;
    ring.kick = THREE.MathUtils.damp(ring.kick, 0, RING_KICK_DECAY, delta);
    ring.phase +=
      config.direction * (config.speed * motion * boost + ring.kick * RING_KICK_TURNS_S) * delta -
      phaseShift * config.dragGain;

    rig.euler.set(
      ring.tiltX + Math.sin(time * TILT_WOBBLE_SPEED + index * WOBBLE_PHASE_X) * TILT_WOBBLE,
      Math.sin(time * YAW_WOBBLE_SPEED + index * WOBBLE_PHASE_Y) * YAW_WOBBLE,
      ring.tiltZ + Math.cos(time * TILT_WOBBLE_SPEED * ROLL_WOBBLE_RATIO + index) * TILT_WOBBLE,
    );
    ring.quaternion.setFromEuler(rig.euler);
  });
}

export interface TileFrame {
  camera: THREE.PerspectiveCamera;
  mesh: THREE.InstancedMesh;
  states: Float32Array;
  time: number;
  delta: number;
  /** Seconds since the entrance started, or -1 before it has. */
  sinceReveal: number;
  aspectScale: number;
  width: number;
  height: number;
  activeIndex: number;
  pinnedIndex: number;
  focusIndex: number;
  activeAmount: number;
  activePosition: THREE.Vector3;
}

/** Writes every tile's matrix and shader state, and records its on-screen footprint for picking. */
export function updateTiles(rig: OrbitRig, frame: TileFrame): void {
  const { camera, mesh, states, time, delta } = frame;
  const camQuaternion = camera.quaternion;

  TILES.forEach((tile, index) => {
    const ring = rig.rings[tile.ringIndex];
    const config = RING_CONFIGS[RING_ORDER[tile.ringIndex]];
    const isActive = index === frame.activeIndex;

    const appear =
      frame.sinceReveal < 0 ? 0 : THREE.MathUtils.clamp((frame.sinceReveal - tile.delay) / APPEAR_DURATION_S, 0, 1);
    rig.appear[index] = appear;

    const fraction = tile.slot / tile.count + ring.phase;
    const angle = angleAtFraction(rig.arcTables[tile.ringIndex], fraction);
    const laneRadial = 1 + tile.lane * LANE_RADIAL;
    rig.position
      .set(
        Math.cos(angle) * config.radiusX * laneRadial * ring.scale * frame.aspectScale,
        tile.lane * LANE_HEIGHT * ring.scale,
        Math.sin(angle) * config.radiusZ * laneRadial * ring.scale,
      )
      .applyQuaternion(ring.quaternion);
    rig.position.y += ring.offsetY;
    rig.position.z += ring.offsetZ;
    rig.position.multiplyScalar(easeOutBack(appear, APPEAR_OVERSHOOT));

    const hoverTarget = isActive || index === frame.pinnedIndex ? 1 : 0;
    rig.hover[index] = THREE.MathUtils.damp(rig.hover[index], hoverTarget, HOVER_DAMP, delta);
    rig.pin[index] = THREE.MathUtils.damp(rig.pin[index], index === frame.pinnedIndex ? 1 : 0, PIN_DAMP, delta);
    const hover = rig.hover[index];

    rig.towardCamera.copy(camera.position).sub(rig.position);
    const cameraDistance = rig.towardCamera.length();
    // lifted along the view ray, so it never changes place on screen but always ends up in front of its neighbours
    const lift = hover * Math.max(HOVER_FORWARD, cameraDistance - HOVER_DEPTH);
    rig.position.addScaledVector(rig.towardCamera, lift / cameraDistance);
    const viewDistance = cameraDistance - lift;
    if (isActive) frame.activePosition.lerp(rig.position, 1 - Math.exp(-HOVER_DAMP * delta));

    const depth = THREE.MathUtils.clamp((cameraDistance - DEPTH_NEAR) / (DEPTH_FAR - DEPTH_NEAR), 0, 1);
    const scale =
      TILE_SIZE *
      ring.tileScale *
      (1 - REAR_SHRINK * depth) *
      (1 + HOVER_GROW * hover) *
      easeOutCubic(Math.min(1, appear * APPEAR_SCALE_SPEED));

    const facing = 1 - hover;
    rig.euler.set(
      rig.position.y * TILE_PITCH_PER_UNIT * facing,
      -rig.position.x * TILE_YAW_PER_UNIT * facing +
        (1 - easeOutCubic(appear)) * APPEAR_FLIP_RAD * (tile.slot % 2 === 0 ? 1 : -1),
      Math.sin(time * TILE_WOBBLE_SPEED + index * TILE_WOBBLE_PHASE) * TILE_ROLL_WOBBLE * facing,
    );
    rig.tilt.setFromEuler(rig.euler);
    rig.orientation.copy(camQuaternion).multiply(rig.tilt);
    rig.matrix.compose(rig.position, rig.orientation, rig.scaleVector.setScalar(Math.max(scale, MIN_TILE_SCALE)));
    mesh.setMatrixAt(index, rig.matrix);

    const dimOthers = isActive || index === frame.pinnedIndex ? 1 : 1 - (1 - OTHER_DIM) * frame.activeAmount;
    const stateOffset = index * 4;
    states[stateOffset] = hover;
    states[stateOffset + 1] = ring.dim * dimOthers;
    states[stateOffset + 2] = rig.pin[index];

    rig.projected.copy(rig.position).project(camera);
    rig.pickX[index] = (rig.projected.x * HALF + HALF) * frame.width;
    rig.pickY[index] = (HALF - rig.projected.y * HALF) * frame.height;
    rig.pickDepth[index] = cameraDistance;
    const pixelsPerUnit = (frame.height * HALF) / (HALF_FOV_TAN * viewDistance);
    rig.pickR[index] = scale * HALF * pixelsPerUnit * PICK_PADDING;
  });
}

/** Nearest tile under a screen point (CSS px), ignoring tiles that are still bursting out or filtered away. */
export function pickTile(rig: OrbitRig, x: number, y: number, focusIndex: number): number {
  let best = -1;
  let bestDepth = Infinity;
  for (let index = 0; index < TILES.length; index += 1) {
    if (rig.appear[index] < PICK_MIN_APPEAR) continue;
    if (focusIndex >= 0 && TILES[index].ringIndex !== focusIndex) continue;
    const reach = rig.pickR[index];
    if (Math.abs(x - rig.pickX[index]) > reach || Math.abs(y - rig.pickY[index]) > reach) continue;
    if (rig.pickDepth[index] < bestDepth) {
      best = index;
      bestDepth = rig.pickDepth[index];
    }
  }
  return best;
}
