/* GLSL for the tech orbit. Everything is authored in linear colour; `colorspace_fragment` converts when a pass renders straight to the screen. */

const NOISE = /* glsl */ `
float hash31(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float valueNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i), hash31(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z
  );
}
float fbm(vec3 p) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int octave = 0; octave < 3; octave++) {
    sum += valueNoise(p) * amplitude;
    p = p * 2.03 + 11.7;
    amplitude *= 0.5;
  }
  return sum;
}
`;

/* ───────────────────────── tiles ───────────────────────── */

export const TILE_VERTEX = /* glsl */ `
attribute vec2 aCell;
attribute vec3 aRim;
attribute vec4 aState; // x hover, y dim, z pinned, w light plate
varying vec3 vNormalW;
varying vec3 vNormalL;
varying vec3 vLocal;
varying vec3 vWorld;
varying float vViewZ;
varying vec2 vCell;
varying vec3 vRim;
varying vec4 vState;

void main() {
  mat4 instanced = modelMatrix * instanceMatrix;
  vec4 world = instanced * vec4(position, 1.0);
  vec4 view = viewMatrix * world;
  vNormalW = normalize(mat3(instanced) * normal);
  vNormalL = normal;
  vLocal = position;
  vWorld = world.xyz;
  vViewZ = -view.z;
  vCell = aCell;
  vRim = aRim;
  vState = aState;
  gl_Position = projectionMatrix * view;
}
`;

export const TILE_FRAGMENT = /* glsl */ `
uniform sampler2D uAtlas;
uniform vec2 uCellSize;
uniform vec3 uBackground;
uniform vec3 uCorePosition;
uniform vec3 uCoreTint;
uniform vec2 uFog;
uniform float uLogoGain;
uniform float uTileCorner;
varying vec3 vNormalW;
varying vec3 vNormalL;
varying vec3 vLocal;
varying vec3 vWorld;
varying float vViewZ;
varying vec2 vCell;
varying vec3 vRim;
varying vec4 vState;

float roundBox(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

void main() {
  float hover = vState.x;
  float dim = vState.y;
  float pinned = vState.z;
  float lightPlate = vState.w;

  vec3 normal = normalize(vNormalW);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float front = smoothstep(0.84, 0.985, vNormalL.z);
  float back = smoothstep(0.84, 0.985, -vNormalL.z);
  float edge = 1.0 - max(front, back);

  vec2 uv = vLocal.xy + 0.5;

  vec3 plateTop = vec3(0.026, 0.037, 0.05);
  vec3 plateBottom = vec3(0.005, 0.009, 0.014);
  vec3 plate = mix(plateBottom, plateTop, smoothstep(0.0, 1.0, uv.y));
  plate += vRim * 0.05 * smoothstep(0.75, 0.0, length(uv - vec2(0.5, -0.05)));
  vec3 lightColor = mix(vec3(0.56, 0.58, 0.6), vec3(0.74, 0.76, 0.77), uv.y);
  plate = mix(plate, lightColor, lightPlate);

  vec2 atlasUv = vCell + (clamp(uv, 0.0, 1.0) * 0.94 + 0.03) * uCellSize;
  vec4 logo = texture2D(uAtlas, atlasUv);
  float gain = uLogoGain + 0.1 * hover;
  vec3 face = plate * (1.0 - logo.a) + logo.rgb * gain;

  float diagonal = uv.x * 0.8 + uv.y * 0.9 - 0.5;
  float sheen = smoothstep(0.0, 0.32, diagonal) * (1.0 - smoothstep(0.32, 0.7, diagonal));
  face += vec3(0.045) * sheen * (1.0 - lightPlate * 0.8);

  float inset = roundBox(vLocal.xy, vec2(0.5), uTileCorner);
  float border = smoothstep(-0.165, -0.145, inset) * (1.0 - smoothstep(-0.125, -0.105, inset));

  vec3 bevelBase = plate * 0.85;
  vec3 color = mix(bevelBase, face, front);
  color = mix(color, plate * 0.7, back);

  vec3 rim = vRim * (edge * (0.4 + 0.5 * hover) + border * front * (0.22 + 0.25 * hover));
  float fresnel = pow(1.0 - clamp(dot(normal, viewDir), 0.0, 1.0), 3.0);
  rim += vRim * fresnel * 0.25;
  color += rim;

  vec3 keyLight = normalize(vec3(-0.4, 0.85, 0.45));
  color += vec3(0.5, 0.56, 0.6) * pow(max(dot(normal, keyLight), 0.0), 5.0) * edge * 0.45;

  vec3 toCore = normalize(uCorePosition - vWorld);
  color += uCoreTint * max(dot(normal, toCore), 0.0) * edge * 0.5;

  color += vec3(0.78, 1.0, 0.24) * pinned * (edge * 0.9 + border * front * 0.9);

  float fog = smoothstep(uFog.x, uFog.y, vViewZ) * 0.72;
  color = mix(uBackground, color, dim * (1.0 - fog));

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

/* ───────────────────────── core ───────────────────────── */

export const CORE_VERTEX = /* glsl */ `
uniform float uBreath;
varying vec3 vObject;
varying vec3 vViewPosition;

void main() {
  vObject = position;
  vec4 view = modelViewMatrix * vec4(position * (1.0 + uBreath), 1.0);
  vViewPosition = view.xyz;
  gl_Position = projectionMatrix * view;
}
`;

export const CORE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uBurst;
uniform vec3 uTint;
varying vec3 vObject;
varying vec3 vViewPosition;
${NOISE}

void main() {
  vec3 normal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  vec3 viewDir = normalize(-vViewPosition);
  float facing = clamp(abs(dot(normal, viewDir)), 0.0, 1.0);
  float fresnel = pow(1.0 - facing, 2.2);

  vec3 flow = vObject * 1.7 + vec3(0.0, uTime * 0.22, uTime * 0.13);
  float field = fbm(flow);
  float veins = pow(1.0 - abs(field * 2.0 - 1.0), 7.0);
  float deep = fbm(vObject * 0.9 - vec3(uTime * 0.07, 0.0, uTime * 0.05));

  float facet = hash31(floor(normal * 7.0 + 9.0));
  vec3 body = vec3(0.006, 0.012, 0.01) + uTint * (0.02 + 0.04 * facet) * (0.6 + deep);

  vec3 energy = uTint * (fresnel * 1.3 + veins * (0.5 + fresnel * 1.0) + pow(facing, 3.0) * deep * 0.22);
  float burst = 1.0 + uBurst * 1.8;
  vec3 color = (body + energy) * burst;

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

/* ───────────────────────── orbit lines ───────────────────────── */

export const TUBE_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalV;
varying float vViewZ;

void main() {
  vUv = uv;
  vNormalV = normalize(normalMatrix * normal);
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vViewZ = -view.z;
  gl_Position = projectionMatrix * view;
}
`;

export const TUBE_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uDim;
uniform float uHighlight;
uniform float uPulseSpeed;
uniform float uPulseSeed;
uniform float uPulseCount;
uniform float uBaseAlpha;
uniform vec2 uFog;
varying vec2 vUv;
varying vec3 vNormalV;
varying float vViewZ;

void main() {
  float soft = pow(clamp(abs(vNormalV.z), 0.0, 1.0), 1.4);
  float behind = fract(uTime * uPulseSpeed + uPulseSeed - vUv.x * uPulseCount);
  float pulse = exp(-behind * 11.0) * smoothstep(1.0, 0.985, behind);
  float fog = 1.0 - smoothstep(uFog.x, uFog.y, vViewZ) * 0.7;
  float intensity = (uBaseAlpha + 0.22 * uHighlight + pulse * (1.7 + uHighlight)) * soft * uDim * fog;
  gl_FragColor = vec4(uColor * intensity, 1.0);
  #include <colorspace_fragment>
}
`;

/* ───────────────────────── beam ───────────────────────── */

export const BEAM_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalV;

void main() {
  vUv = uv;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const BEAM_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uAmount;
uniform float uFlowSpeed;
varying vec2 vUv;
varying vec3 vNormalV;

void main() {
  float across = clamp(abs(vNormalV.z), 0.0, 1.0);
  float coreLine = pow(across, 7.0) * 1.4 + pow(across, 1.6) * 0.3;
  float flow = 0.5 + 0.5 * sin(vUv.y * 22.0 - uTime * uFlowSpeed);
  float ends = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
  float intensity = coreLine * (0.55 + flow * 1.1) * ends * uAmount;
  gl_FragColor = vec4(uColor * intensity, 1.0);
  #include <colorspace_fragment>
}
`;

/* ───────────────────────── star dust ───────────────────────── */

export const PARTICLE_VERTEX = /* glsl */ `
attribute vec4 aSeed; // x size, y phase, z drift speed, w tint
uniform float uTime;
uniform float uPixelRatio;
uniform float uSizeScale;
varying float vAlpha;
varying float vTint;

void main() {
  vec3 drifted = position;
  drifted.y += sin(uTime * aSeed.z + aSeed.y * 6.2831) * 0.4;
  drifted.x += cos(uTime * aSeed.z * 0.7 + aSeed.y * 12.0) * 0.3;
  vec4 view = modelViewMatrix * vec4(drifted, 1.0);
  float distanceToCamera = -view.z;
  gl_Position = projectionMatrix * view;
  gl_PointSize = aSeed.x * uPixelRatio * uSizeScale / distanceToCamera;
  float twinkle = 0.55 + 0.45 * sin(uTime * (0.5 + aSeed.z) + aSeed.y * 40.0);
  float bokeh = step(5.0, aSeed.x);
  vAlpha = twinkle * smoothstep(46.0, 14.0, distanceToCamera) * mix(1.0, 0.16, bokeh);
  vTint = aSeed.w;
}
`;

export const PARTICLE_FRAGMENT = /* glsl */ `
uniform vec3 uColorA;
uniform vec3 uColorB;
varying float vAlpha;
varying float vTint;

void main() {
  float radius = length(gl_PointCoord - 0.5);
  float disc = smoothstep(0.5, 0.0, radius);
  vec3 color = mix(uColorA, uColorB, vTint) * disc * disc * vAlpha * 0.9;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;
