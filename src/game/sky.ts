import * as THREE from 'three';
import { getRealmBlendAtZ, REALMS } from './worldData';
import { blendedVisualAtZ } from './realmVisuals';
import { makeRng } from './geoutils';

/**
 * Atmosphere dome: vertical gradient, sun/moon disc with halo, drifting
 * cloud bands, starfield, nebula sheets and the xuan ghost aurora.
 * All colors blend continuously across realm boundaries.
 */

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}
`;

const SKY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;

uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uFog;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uSunSize;
uniform float uCloud;
uniform float uNebula;
uniform float uAurora;
uniform float uMoon;
uniform float uTime;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += vnoise(p) * a;
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;

  // Vertical gradient with a bright horizon band
  float grad = smoothstep(-0.02, 0.55, h);
  vec3 col = mix(uHorizon, uTop, grad);
  // Below-horizon haze melts into the fog color of the current realm
  col = mix(uFog * 0.85, col, smoothstep(-0.35, 0.02, h));

  // Sun / moon disc + halo
  float d = dot(dir, normalize(uSunDir));
  float disc = smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.55, d);
  float halo = pow(max(d, 0.0), 120.0) * 0.55 + pow(max(d, 0.0), 18.0) * 0.2;
  vec3 sunTint = mix(uSunColor, vec3(0.86, 0.9, 1.02), uMoon);
  col += sunTint * (disc * 2.4 + halo);
  // Lunar cool rim for the xuan moon
  col += vec3(0.1, 0.16, 0.22) * uMoon * pow(max(d, 0.0), 300.0) * 2.0;

  // Cloud band (upper atmosphere, stretched noise, slow drift)
  if (uCloud > 0.001) {
    vec2 cp = vec2(dir.x, dir.z) / max(0.12, dir.y + 0.28);
    float cl = fbm(cp * 1.4 + vec2(uTime * 0.011, uTime * 0.004));
    float band = smoothstep(0.08, 0.4, h) * (1.0 - smoothstep(0.55, 0.95, h));
    float coverage = smoothstep(0.55, 0.78, cl) * band * uCloud;
    vec3 cloudLit = mix(uHorizon * 1.22 + uSunColor * 0.35, uTop * 1.05, 0.4);
    col = mix(col, cloudLit, coverage * 0.75);
  }

  // Nebula sheets (immortal void / faint divine glow)
  if (uNebula > 0.001) {
    float nb = fbm(vec2(atan(dir.z, dir.x) * 2.4, dir.y * 3.5) + vec2(uTime * 0.005, 0.0));
    float nb2 = fbm(vec2(atan(dir.z, dir.x) * 5.1 + 3.7, dir.y * 6.2));
    float mask = smoothstep(0.25, 0.75, abs(nb - 0.5) * -1.0 + 0.5) * step(0.02, h + 0.1);
    vec3 nebCol = mix(vec3(0.32, 0.1, 0.5), vec3(0.9, 0.62, 0.28), smoothstep(0.3, 0.8, nb2));
    col += nebCol * mask * uNebula * 0.4;
  }

  // Ghost aurora (xuan): vertical curtains
  if (uAurora > 0.001) {
    float ang = atan(dir.z, dir.x);
    float curtain = sin(ang * 6.0 + uTime * 0.35) * 0.5 + 0.5;
    float curtain2 = sin(ang * 11.0 - uTime * 0.22) * 0.5 + 0.5;
    float band = smoothstep(0.18, 0.42, h) * (1.0 - smoothstep(0.55, 0.85, h));
    float glow = pow(curtain * 0.6 + curtain2 * 0.4, 2.2) * band * uAurora;
    col += mix(vec3(0.1, 0.55, 0.42), vec3(0.4, 0.2, 0.6), curtain2) * glow * 0.55;
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

export interface SkyRig {
  group: THREE.Group;
  update(playerZ: number, elapsed: number): void;
  sunDir: THREE.Vector3;
}

export function createSkyRig(): SkyRig {
  const group = new THREE.Group();
  group.name = 'sky-rig';

  const uniforms = {
    uTop: { value: new THREE.Color('#2b3e58') },
    uHorizon: { value: new THREE.Color('#e8a86b') },
    uFog: { value: new THREE.Color('#d99e6c') },
    uSunColor: { value: new THREE.Color('#ffd49c') },
    uSunDir: { value: new THREE.Vector3(0.4, 0.24, 0.88) },
    uSunSize: { value: 0.0125 },
    uCloud: { value: 0.55 },
    uNebula: { value: 0 },
    uAurora: { value: 0 },
    uMoon: { value: 0 },
    uTime: { value: 0 },
  };

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1200, 48, 32),
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
  dome.renderOrder = -100;
  dome.frustumCulled = false;
  group.add(dome);

  // Crisp starfield as points on a large sphere (dome shader stars smear).
  const starCount = 2600;
  const starPos = new Float32Array(starCount * 3);
  const starPhase = new Float32Array(starCount);
  const starSize = new Float32Array(starCount);
  const starTint = new Float32Array(starCount * 3);
  const rng = makeRng(20471);
  const warm = new THREE.Color('#ffe9c4');
  const cold = new THREE.Color('#bcd7ff');
  for (let i = 0; i < starCount; i++) {
    const u = rng() * 2 - 1;
    const theta = rng() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    // Only above the horizon band
    const y = Math.abs(u) * 0.92 + 0.06;
    const rr = Math.sqrt(Math.max(0, 1 - y * y));
    starPos[i * 3] = Math.cos(theta) * rr * 1150;
    starPos[i * 3 + 1] = y * 1150;
    starPos[i * 3 + 2] = Math.sin(theta) * rr * 1150;
    starPhase[i] = rng() * Math.PI * 2;
    starSize[i] = 1.6 + Math.pow(rng(), 3) * 7.5;
    const t = rng();
    const c = warm.clone().lerp(cold, t);
    starTint[i * 3] = c.r;
    starTint[i * 3 + 1] = c.g;
    starTint[i * 3 + 2] = c.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  starGeo.setAttribute('aTint', new THREE.BufferAttribute(starTint, 3));

  const starUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0.05 },
    uPixelRatio: { value: 1 },
  };
  const starMat = new THREE.ShaderMaterial({
    uniforms: starUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      attribute vec3 aTint;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vTint;
      varying float vTwinkle;
      void main() {
        vTint = aTint;
        vTwinkle = 0.72 + 0.28 * sin(uTime * (0.6 + fract(aPhase) * 1.7) + aPhase * 7.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * vTwinkle;
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      uniform float uOpacity;
      varying vec3 vTint;
      varying float vTwinkle;
      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float d = dot(uv, uv);
        float a = clamp(1.0 - d, 0.0, 1.0);
        a *= a;
        gl_FragColor = vec4(vTint * vTwinkle, a * uOpacity);
      }
    `,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  stars.renderOrder = -99;
  group.add(stars);

  const sunDir = new THREE.Vector3(0.4, 0.24, 0.88);
  const tmpTop = new THREE.Color();
  const tmpHorizon = new THREE.Color();
  const tmpFog = new THREE.Color();
  const tmpSun = new THREE.Color();

  return {
    group,
    sunDir,
    update(playerZ: number, elapsed: number) {
      const { a, b, t } = getRealmBlendAtZ(playerZ);
      const ca = REALMS[a.index];
      const cb = REALMS[b.index];
      tmpTop.set(ca.skyTop).lerp(new THREE.Color(cb.skyTop), t);
      tmpHorizon.set(ca.skyHorizon).lerp(new THREE.Color(cb.skyHorizon), t);
      tmpFog.set(ca.fogColor).lerp(new THREE.Color(cb.fogColor), t);
      tmpSun.set(ca.sunColor).lerp(new THREE.Color(cb.sunColor), t);
      uniforms.uTop.value.copy(tmpTop);
      uniforms.uHorizon.value.copy(tmpHorizon);
      uniforms.uFog.value.copy(tmpFog);
      uniforms.uSunColor.value.copy(tmpSun);
      const v = blendedVisualAtZ(playerZ, sunDir);
      uniforms.uSunDir.value.copy(sunDir);
      uniforms.uSunSize.value = v.sunDiscSize;
      uniforms.uCloud.value = v.cloudAmount;
      uniforms.uNebula.value = v.nebula;
      uniforms.uAurora.value = v.aurora;
      uniforms.uMoon.value = v.moon;
      uniforms.uTime.value = elapsed;
      starUniforms.uTime.value = elapsed;
      starUniforms.uOpacity.value = v.stars;
      dome.position.set(0, 0, playerZ * 0.0);
      stars.position.y = 0;
    },
  };
}
