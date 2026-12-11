"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

// Shared primary sun direction aligned with SceneCanvas directionalLight [48, 34, 62]
const SUN_DIRECTION = new THREE.Vector3(48, 34, 62).normalize();

// Single shared Horizon Atmospheric Mist palette used identically by Sky Dome, Ocean Shader & Fog
export const HORIZON_COLOR = "#6E94B8";
export const HORIZON_WARM_COLOR = "#9CB8D4";

const CLOUD_Z_MIN = -200;
const CLOUD_Z_MAX = 200;
const CLOUD_Z_SPAN = CLOUD_Z_MAX - CLOUD_Z_MIN;

// Strict Aircraft Bounding-Box Exclusion Zone constants
const DECK_MAX_Y = -7.8; // Main cloud deck stays strictly below aircraft belly (Y < -7.5)
const SIDE_MIN_ABS_X = 18.0; // Mid-altitude side clouds stay strictly outside fuselage/wing root (|X| > 16)

interface HorizontalCloudCluster {
  x: number;
  y: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  speed: number;
  seed: number;
  density: number;
  shear: number;
}

interface SideBillboardCloud {
  x: number;
  y: number;
  z: number;
  scaleX: number;
  scaleY: number;
  speed: number;
  seed: number;
  density: number;
  shear: number;
}

function createSeededRandom(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================================
// 1. SEAMLESS 35,000 FT STRATOSPHERE-TO-HORIZON ATMOSPHERIC SKY DOME
// ============================================================================
const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uMidCobaltColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uHorizonWarmColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDirection;

  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    vec3 sunDir = normalize(uSunDirection);
    float elev = dir.y;

    vec2 horizDir = normalize(dir.xz + vec2(1e-5));
    vec2 sunHoriz = normalize(sunDir.xz + vec2(1e-5));
    float sunAzimuth = pow(max(dot(horizDir, sunHoriz), 0.0), 2.4);
    vec3 horizonMist = mix(uHorizonColor, uHorizonWarmColor, sunAzimuth * 0.72);

    float posElev = max(elev, 0.0);
    vec3 sky = mix(horizonMist, uMidCobaltColor, smoothstep(0.0, 0.28, posElev));
    sky = mix(sky, uZenithColor, smoothstep(0.18, 0.76, posElev));

    if (elev < 0.0) {
      sky = horizonMist;
    }

    float sunDot = max(dot(dir, sunDir), 0.0);
    float horizonGlow = exp(-abs(elev - 0.02) * 14.0) * pow(sunDot, 3.0) * 0.24;
    float mieHalo = pow(sunDot, 10.0) * 0.22 + pow(sunDot, 72.0) * 0.42;
    float sunDisc = smoothstep(0.9984, 0.9995, sunDot) * 1.4;
    sky += uSunColor * (horizonGlow + mieHalo + sunDisc) * smoothstep(-0.04, 0.03, elev);

    gl_FragColor = vec4(sky, 1.0);
  }
`;

// ============================================================================
// 2. FAST 60 FPS HIGH-ALTITUDE OCEAN SHADER (ALWAYS LIVE IN SCROLL_FLOW & SEAT_POV)
// ============================================================================
const OCEAN_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDirection;
  uniform vec3 uSunColor;
  uniform vec3 uDeepColor;
  uniform vec3 uCrestColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uHorizonWarmColor;
  uniform float uFadeStart;
  uniform float uFadeEnd;

  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  const mat2 ROT_MAT = mat2(0.80, -0.60, 0.60, 0.80);

  float oceanHeight(vec2 p, float t, float detailFade) {
    float h = sin(dot(p, vec2(0.11, 0.07)) + t * 0.75) * 0.25
            + sin(dot(p, vec2(-0.08, 0.14)) - t * 0.58) * 0.20;

    vec2 q = p * 0.09;
    float n1 = valueNoise(q + vec2(t * 0.18, -t * 0.30));
    q = ROT_MAT * q * 2.1 + vec2(13.7, 7.3);
    float n2 = valueNoise(q + vec2(-t * 0.15, t * 0.24));
    h += (n1 - 0.5) * 0.36 + (n2 - 0.5) * 0.20 * (0.4 + 0.6 * detailFade);

    float micro = valueNoise(p * 0.58 + vec2(t * 0.42, -t * 0.55)) - 0.5;
    h += micro * 0.095 * detailFade;
    return h;
  }

  void main() {
    vec3 viewVec = cameraPosition - vWorldPos;
    float camDist = length(viewVec);
    vec3 V = viewVec / max(camDist, 0.0001);
    vec3 L = normalize(uSunDirection);

    vec2 viewHorizDir = normalize(vWorldPos.xz - cameraPosition.xz + vec2(1e-5));
    vec2 sunHoriz = normalize(L.xz + vec2(1e-5));
    float sunAzimuth = pow(max(dot(viewHorizDir, sunHoriz), 0.0), 2.4);
    vec3 horizonMist = mix(uHorizonColor, uHorizonWarmColor, sunAzimuth * 0.72);

    float radialDist = max(length(vWorldPos.xz), length(vWorldPos.xz - cameraPosition.xz));
    float smoothHorizon = smoothstep(uFadeStart, uFadeEnd, radialDist);
    float expHaze = 1.0 - exp(-pow(camDist * 0.0044, 2.0));
    float horizonFactor = clamp(max(smoothHorizon, expHaze * 0.92), 0.0, 1.0);

    if (horizonFactor > 0.994) {
      gl_FragColor = vec4(horizonMist, 1.0);
      return;
    }

    vec2 flowPos = vWorldPos.xz + vec2(0.0, uTime * 12.5);
    float detailFade = exp(-camDist * 0.0068);
    float eps = clamp(camDist * 0.0048, 0.2, 2.2);

    float hC = oceanHeight(flowPos, uTime, detailFade);
    float hX = oceanHeight(flowPos + vec2(eps, 0.0), uTime, detailFade);
    float hZ = oceanHeight(flowPos + vec2(0.0, eps), uTime, detailFade);

    vec3 N = normalize(vec3((hC - hX) / eps * 0.44, 1.0, (hC - hZ) / eps * 0.44));

    float NdotL = max(dot(N, L), 0.0);
    float crestMask = smoothstep(-0.18, 0.28, hC);
    vec3 waterBase = mix(uDeepColor, uCrestColor, clamp(crestMask * 0.65 + NdotL * 0.45, 0.0, 1.0));

    float NdotV = max(dot(N, V), 0.0);
    float fresnel = 0.03 + 0.97 * pow(1.0 - NdotV, 4.6);

    vec3 R = reflect(-V, N);
    vec3 skyRefl = mix(horizonMist, vec3(0.08, 0.18, 0.34), smoothstep(0.0, 0.48, clamp(R.y, 0.0, 1.0)));

    vec3 color = mix(waterBase, skyRefl, fresnel * 0.85);

    vec3 H = normalize(L + V);
    float NdotH = max(dot(N, H), 0.0);
    float specBroad = pow(NdotH, 48.0) * 0.28;
    float specGlint = pow(NdotH, 360.0) * 2.0 * (0.45 + 0.55 * detailFade);
    color += uSunColor * (specBroad + specGlint) * (0.35 + 0.65 * fresnel);

    color = mix(color, horizonMist, horizonFactor);
    gl_FragColor = vec4(color, 1.0);
  }
`;

// ============================================================================
// 3A. LOWER HORIZONTAL CLOUD DECK SHADER (18 WELL-SPACED CLUSTERS, Y < -7.8)
// ============================================================================
const DECK_CLOUD_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aOffset;
  attribute vec3 aScale;
  attribute vec3 aRotTilt;
  attribute float aSeed;
  attribute float aDensity;
  attribute float aShear;

  varying vec2 vUv;
  varying float vSeed;
  varying float vDensity;
  varying float vShear;
  varying float vFade;
  varying float vSunForward;

  uniform vec3 uSunDirection;
  uniform float uZSpanHalf;

  mat3 rotYMat(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
  }
  mat3 rotXMat(float a) {
    float c = cos(a), s = sin(a);
    return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
  }
  mat3 rotZMat(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, -s, 0.0, s, c, 0.0, 0.0, 0.0, 1.0);
  }

  void main() {
    vUv = uv;
    vSeed = aSeed;
    vDensity = aDensity;
    vShear = aShear;

    vec3 local = position * aScale;
    mat3 orient = rotYMat(aRotTilt.x) * rotXMat(aRotTilt.y) * rotZMat(aRotTilt.z);
    vec3 worldPos = aOffset + orient * local;

    float zNorm = abs(aOffset.z) / max(uZSpanHalf, 1.0);
    float zFade = 1.0 - smoothstep(0.66, 0.98, zNorm);
    float dist = length(cameraPosition - aOffset);
    float nearFade = smoothstep(5.5, 15.0, dist);
    float farFade = 1.0 - smoothstep(155.0, 260.0, dist);
    vFade = zFade * nearFade * farFade;

    vec3 viewDir = normalize(worldPos - cameraPosition);
    vSunForward = pow(max(dot(viewDir, normalize(uSunDirection)), 0.0), 3.0);

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

// ============================================================================
// 3B. FAST-MOVING SIDE WINDOW BILLBOARD CLOUD SHADER (X = ±18..±45, Y = -5..+3)
//     Camera-facing so clouds stay lush & vivid when looking horizontally out SEAT_POV windows!
// ============================================================================
const SIDE_CLOUD_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aOffset;
  attribute vec2 aScale;
  attribute float aSeed;
  attribute float aDensity;
  attribute float aShear;

  varying vec2 vUv;
  varying float vSeed;
  varying float vDensity;
  varying float vShear;
  varying float vFade;
  varying float vSunForward;

  uniform vec3 uSunDirection;
  uniform float uZSpanHalf;

  void main() {
    vUv = uv;
    vSeed = aSeed;
    vDensity = aDensity;
    vShear = aShear;

    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

    vec3 worldPos = aOffset
      + camRight * position.x * aScale.x
      + camUp * position.y * aScale.y;

    float zNorm = abs(aOffset.z) / max(uZSpanHalf, 1.0);
    float zFade = 1.0 - smoothstep(0.68, 0.98, zNorm);
    float dist = length(cameraPosition - aOffset);
    float nearFade = smoothstep(8.0, 16.0, dist);
    float farFade = 1.0 - smoothstep(150.0, 240.0, dist);
    vFade = zFade * nearFade * farFade;

    vec3 viewDir = normalize(worldPos - cameraPosition);
    vSunForward = pow(max(dot(viewDir, normalize(uSunDirection)), 0.0), 3.0);

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const CLOUD_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uBottomColor;
  uniform vec3 uSunTint;
  uniform vec3 uHorizonMist;
  uniform float uOpacity;
  uniform float uSideBillboardMode;

  varying vec2 vUv;
  varying float vSeed;
  varying float vDensity;
  varying float vShear;
  varying float vFade;
  varying float vSunForward;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm3(vec2 p) {
    float v = 0.0;
    float a = 0.54;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * noise2D(p);
      p = rot * p * 2.05 + vec2(4.1, 2.7);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;

    vec2 warped = p;
    warped.x += p.y * vShear;
    float warpN = fbm3(vUv * vec2(2.6, 4.2) + vec2(vSeed * 11.7, vSeed * 5.3));
    warped += vec2(warpN - 0.5, (warpN - 0.5) * 0.7) * 0.58;

    // 4-lobe asymmetric cumulus/stratus silhouette
    float l1 = length((warped - vec2(-0.34, -0.08)) * vec2(1.1, 1.55));
    float l2 = length((warped - vec2(0.28, 0.12)) * vec2(1.05, 1.45));
    float l3 = length((warped - vec2(0.02, -0.20)) * vec2(0.92, 1.65));
    float l4 = length((warped - vec2(-0.08, 0.22)) * vec2(1.25, 1.35));
    float lobeField = min(min(l1, l2), min(l3, l4));

    vec2 noiseScale = mix(vec2(3.2, 3.6), vec2(2.6, 4.8), uSideBillboardMode);
    float detail = fbm3(vUv * noiseScale + vec2(vSeed * 19.3, vSeed * 7.1));

    float edgeFade = smoothstep(1.02, 0.16, lobeField);
    float shape = smoothstep(
      mix(0.22, 0.26, uSideBillboardMode),
      mix(0.76, 0.84, uSideBillboardMode),
      edgeFade * (0.52 + detail * 0.72)
    );

    float quadFeather = smoothstep(0.0, 0.16, vUv.x)
      * smoothstep(1.0, 0.84, vUv.x)
      * smoothstep(0.0, 0.16, vUv.y)
      * smoothstep(1.0, 0.84, vUv.y);

    float alpha = shape * quadFeather * uOpacity * vDensity * vFade;
    if (alpha < 0.01) discard;

    // Vertical sunlit top-to-underside shading for side billboards + detail shading for lower deck
    float verticalShade = mix(detail * 0.75 + shape * 0.35 - 0.12, smoothstep(-0.5, 0.6, p.y + (detail - 0.5) * 0.5), uSideBillboardMode);
    float sunLit = clamp(verticalShade, 0.0, 1.0);
    vec3 col = mix(uBottomColor, uTopColor, sunLit);
    col += uSunTint * ((1.0 - shape * 0.6) * vSunForward * 0.24 + sunLit * 0.08);
    col = mix(uHorizonMist, col, 0.35 + 0.65 * vFade);

    gl_FragColor = vec4(col, alpha);
  }
`;

function createDeckCloudGeometry(clusters: HorizontalCloudCluster[]): {
  geometry: THREE.InstancedBufferGeometry;
  offsetAttr: THREE.InstancedBufferAttribute;
} {
  const base = new THREE.PlaneGeometry(1, 1);
  base.rotateX(-Math.PI / 2);

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.attributes.position = base.attributes.position;
  geometry.attributes.uv = base.attributes.uv;

  const count = clusters.length;
  const offsets = new Float32Array(count * 3);
  const scales = new Float32Array(count * 3);
  const rotTilts = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const densities = new Float32Array(count);
  const shears = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const c = clusters[i];
    offsets[i * 3] = c.x;
    offsets[i * 3 + 1] = c.y;
    offsets[i * 3 + 2] = c.z;
    scales[i * 3] = c.scaleX;
    scales[i * 3 + 1] = c.scaleY;
    scales[i * 3 + 2] = c.scaleZ;
    rotTilts[i * 3] = c.rotY;
    rotTilts[i * 3 + 1] = c.tiltX;
    rotTilts[i * 3 + 2] = c.tiltZ;
    seeds[i] = c.seed;
    densities[i] = c.density;
    shears[i] = c.shear;
  }

  const offsetAttr = new THREE.InstancedBufferAttribute(offsets, 3);
  offsetAttr.setUsage(THREE.DynamicDrawUsage);

  geometry.setAttribute("aOffset", offsetAttr);
  geometry.setAttribute("aScale", new THREE.InstancedBufferAttribute(scales, 3));
  geometry.setAttribute(
    "aRotTilt",
    new THREE.InstancedBufferAttribute(rotTilts, 3)
  );
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
  geometry.setAttribute(
    "aDensity",
    new THREE.InstancedBufferAttribute(densities, 1)
  );
  geometry.setAttribute(
    "aShear",
    new THREE.InstancedBufferAttribute(shears, 1)
  );
  geometry.instanceCount = count;

  base.dispose();
  return { geometry, offsetAttr };
}

function createSideCloudGeometry(clouds: SideBillboardCloud[]): {
  geometry: THREE.InstancedBufferGeometry;
  offsetAttr: THREE.InstancedBufferAttribute;
} {
  const base = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.attributes.position = base.attributes.position;
  geometry.attributes.uv = base.attributes.uv;

  const count = clouds.length;
  const offsets = new Float32Array(count * 3);
  const scales = new Float32Array(count * 2);
  const seeds = new Float32Array(count);
  const densities = new Float32Array(count);
  const shears = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const c = clouds[i];
    offsets[i * 3] = c.x;
    offsets[i * 3 + 1] = c.y;
    offsets[i * 3 + 2] = c.z;
    scales[i * 2] = c.scaleX;
    scales[i * 2 + 1] = c.scaleY;
    seeds[i] = c.seed;
    densities[i] = c.density;
    shears[i] = c.shear;
  }

  const offsetAttr = new THREE.InstancedBufferAttribute(offsets, 3);
  offsetAttr.setUsage(THREE.DynamicDrawUsage);

  geometry.setAttribute("aOffset", offsetAttr);
  geometry.setAttribute("aScale", new THREE.InstancedBufferAttribute(scales, 2));
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
  geometry.setAttribute(
    "aDensity",
    new THREE.InstancedBufferAttribute(densities, 1)
  );
  geometry.setAttribute(
    "aShear",
    new THREE.InstancedBufferAttribute(shears, 1)
  );
  geometry.instanceCount = count;

  base.dispose();
  return { geometry, offsetAttr };
}

/**
 * 18 well-spaced asymmetric lower cloud deck clusters strictly below aircraft belly (Y < -7.8)
 */
function buildLowerDeckClusters(): HorizontalCloudCluster[] {
  const rand = createSeededRandom(909101);
  const clusters: HorizontalCloudCluster[] = [];
  const cols = 3;
  const rows = 6;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cellX = ((c + 0.5) / cols - 0.5) * 240 + (rand() - 0.5) * 44;
      const cellZ =
        CLOUD_Z_MIN +
        ((r + 0.5) / rows) * CLOUD_Z_SPAN +
        (rand() - 0.5) * 32;
      // Enforce strict belly clearance (Y <= -12.5, far below DECK_MAX_Y = -7.8)
      const y = Math.min(
        DECK_MAX_Y,
        -12.5 - ((r * cols + c) % 4) * 2.2 - rand() * 1.4
      );

      const macro = 13.0 + rand() * 4.5;
      clusters.push({
        x: cellX,
        y,
        z: cellZ,
        scaleX: (1.8 + rand() * 2.1) * macro,
        scaleY: 1,
        scaleZ: (2.6 + rand() * 3.4) * macro,
        rotY: (rand() - 0.5) * 0.7,
        tiltX: (rand() - 0.5) * 0.05,
        tiltZ: (rand() - 0.5) * 0.05,
        speed: 15.0 + rand() * 5.5,
        seed: rand() * 100,
        density: 0.78 + rand() * 0.22,
        shear: (rand() - 0.5) * 0.9,
      });
    }
  }

  return clusters;
}

/**
 * 12 dedicated fast-moving high-altitude side clouds positioned outside left & right windows
 * (X = ±18 to ±45, Y = -5 to +3) for unmistakable live motion when looking out SEAT_POV windows.
 */
function buildSideWindowClouds(): SideBillboardCloud[] {
  const rand = createSeededRandom(909202);
  const clouds: SideBillboardCloud[] = [];
  const count = 12;

  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    // Strict lateral exclusion zone: |X| in [18, 45] (never clips fuselage or cabin floor)
    const absX = SIDE_MIN_ABS_X + rand() * 27.0;
    const x = side * absX;
    const y = -5.0 + rand() * 8.0; // Y = -5.0 .. +3.0 right in the window sightline!
    const z =
      CLOUD_Z_MIN +
      ((i + 0.5) / count) * CLOUD_Z_SPAN +
      (rand() - 0.5) * 18;

    const width = 16.0 + rand() * 18.0;
    const height = width * (0.36 + rand() * 0.2);

    clouds.push({
      x,
      y,
      z,
      scaleX: width,
      scaleY: height,
      // Fast cruising stream past the wingtips & cabin windows
      speed: 34.0 + rand() * 16.0,
      seed: rand() * 100,
      density: 0.72 + rand() * 0.28,
      shear: side * (0.4 + rand() * 0.55),
    });
  }

  return clouds;
}

function advanceOceanUniform(mat: THREE.ShaderMaterial, dt: number) {
  mat.uniforms.uTime.value += dt;
}

function advanceDeckClusters(
  clusters: HorizontalCloudCluster[],
  attr: THREE.InstancedBufferAttribute,
  dt: number
) {
  const arr = attr.array as Float32Array;
  for (let i = 0; i < clusters.length; i++) {
    const c = clusters[i];
    c.z -= c.speed * dt;
    if (c.z < CLOUD_Z_MIN) {
      c.z += CLOUD_Z_SPAN;
      // Guarantee exclusion zone stays enforced on recycle
      if (c.y > DECK_MAX_Y) c.y = DECK_MAX_Y;
    }
    arr[i * 3 + 2] = c.z;
  }
  attr.needsUpdate = true;
}

function advanceSideClouds(
  clouds: SideBillboardCloud[],
  attr: THREE.InstancedBufferAttribute,
  dt: number
) {
  const arr = attr.array as Float32Array;
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    c.z -= c.speed * dt;
    if (c.z < CLOUD_Z_MIN) {
      c.z += CLOUD_Z_SPAN;
      // Guarantee lateral exclusion zone (|X| >= 18) stays strictly enforced on recycle
      if (Math.abs(c.x) < SIDE_MIN_ABS_X) {
        c.x = (c.x >= 0 ? 1 : -1) * SIDE_MIN_ABS_X;
      }
    }
    arr[i * 3 + 2] = c.z;
  }
  attr.needsUpdate = true;
}

export function InFlightEnvironment() {
  const oceanMatRef = useRef<THREE.ShaderMaterial>(null);

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uZenithColor: { value: new THREE.Color("#060D1E") },
          uMidCobaltColor: { value: new THREE.Color("#1A355C") },
          uHorizonColor: { value: new THREE.Color(HORIZON_COLOR) },
          uHorizonWarmColor: { value: new THREE.Color(HORIZON_WARM_COLOR) },
          uSunColor: { value: new THREE.Color("#FFF4E0") },
          uSunDirection: { value: SUN_DIRECTION.clone() },
        },
      }),
    []
  );

  const oceanMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: OCEAN_VERTEX_SHADER,
        fragmentShader: OCEAN_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uSunDirection: { value: SUN_DIRECTION.clone() },
          uSunColor: { value: new THREE.Color("#FFF4E0") },
          uDeepColor: { value: new THREE.Color("#040D1A") },
          uCrestColor: { value: new THREE.Color("#0D223D") },
          uHorizonColor: { value: new THREE.Color(HORIZON_COLOR) },
          uHorizonWarmColor: { value: new THREE.Color(HORIZON_WARM_COLOR) },
          uFadeStart: { value: 120.0 },
          uFadeEnd: { value: 390.0 },
        },
      }),
    []
  );

  const deckCloudMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: DECK_CLOUD_VERTEX_SHADER,
        fragmentShader: CLOUD_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTopColor: { value: new THREE.Color("#F8FAFC") },
          uBottomColor: { value: new THREE.Color("#475569") },
          uSunTint: { value: new THREE.Color("#FFF4E0") },
          uHorizonMist: { value: new THREE.Color(HORIZON_COLOR) },
          uOpacity: { value: 0.72 },
          uSideBillboardMode: { value: 0.0 },
          uSunDirection: { value: SUN_DIRECTION.clone() },
          uZSpanHalf: { value: CLOUD_Z_MAX },
        },
      }),
    []
  );

  const sideCloudMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SIDE_CLOUD_VERTEX_SHADER,
        fragmentShader: CLOUD_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTopColor: { value: new THREE.Color("#F8FAFC") },
          uBottomColor: { value: new THREE.Color("#64748B") },
          uSunTint: { value: new THREE.Color("#FFF4E0") },
          uHorizonMist: { value: new THREE.Color(HORIZON_COLOR) },
          uOpacity: { value: 0.62 },
          uSideBillboardMode: { value: 1.0 },
          uSunDirection: { value: SUN_DIRECTION.clone() },
          uZSpanHalf: { value: CLOUD_Z_MAX },
        },
      }),
    []
  );

  const cloudLayers = useMemo(() => {
    const deckClusters = buildLowerDeckClusters();
    const sideClouds = buildSideWindowClouds();
    const deck = createDeckCloudGeometry(deckClusters);
    const side = createSideCloudGeometry(sideClouds);
    return {
      deckClusters,
      sideClouds,
      deckGeometry: deck.geometry,
      deckOffsetAttr: deck.offsetAttr,
      sideGeometry: side.geometry,
      sideOffsetAttr: side.offsetAttr,
    };
  }, []);

  const cloudAnimRef = useRef<{
    deckClusters: HorizontalCloudCluster[];
    sideClouds: SideBillboardCloud[];
    deckAttr: THREE.InstancedBufferAttribute;
    sideAttr: THREE.InstancedBufferAttribute;
  } | null>(null);

  useEffect(() => {
    cloudAnimRef.current = {
      deckClusters: cloudLayers.deckClusters,
      sideClouds: cloudLayers.sideClouds,
      deckAttr: cloudLayers.deckOffsetAttr,
      sideAttr: cloudLayers.sideOffsetAttr,
    };

    return () => {
      skyMaterial.dispose();
      oceanMaterial.dispose();
      deckCloudMaterial.dispose();
      sideCloudMaterial.dispose();
      cloudLayers.deckGeometry.dispose();
      cloudLayers.sideGeometry.dispose();
    };
  }, [
    skyMaterial,
    oceanMaterial,
    deckCloudMaterial,
    sideCloudMaterial,
    cloudLayers,
  ]);

  // Continuous parallax motion — NEVER pauses in SCROLL_FLOW or SEAT_POV
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    if (oceanMatRef.current) {
      advanceOceanUniform(oceanMatRef.current, dt);
    }

    const anim = cloudAnimRef.current;
    if (anim) {
      advanceDeckClusters(anim.deckClusters, anim.deckAttr, dt);
      advanceSideClouds(anim.sideClouds, anim.sideAttr, dt);
    }
  });

  return (
    <group name="InFlight_Environment">
      {/* 35,000 ft Seamless Stratosphere-to-Horizon Atmospheric Dome */}
      <mesh name="Stratosphere_SkyDome" material={skyMaterial} scale={420}>
        <sphereGeometry args={[1, 36, 24]} />
      </mesh>

      {/* High-Altitude FBM Ocean dissolving seamlessly into HORIZON_COLOR */}
      <mesh
        name="Deep_Ocean_Surface"
        position={[0, -28, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[960, 960, 1, 1]} />
        <primitive object={oceanMaterial} attach="material" ref={oceanMatRef} />
      </mesh>

      {/* 18 Lower Cloud Deck Clusters (strictly Y < -7.8 below aircraft belly) */}
      <mesh
        name="Parallax_Lower_Cloud_Deck"
        geometry={cloudLayers.deckGeometry}
        material={deckCloudMaterial}
        frustumCulled={false}
        renderOrder={1}
      />

      {/* 12 Fast-Moving High-Altitude Side Window Clouds (X = ±18..±45, Y = -5..+3) */}
      <mesh
        name="Parallax_Side_Window_Clouds"
        geometry={cloudLayers.sideGeometry}
        material={sideCloudMaterial}
        frustumCulled={false}
        renderOrder={2}
      />
    </group>
  );
}
