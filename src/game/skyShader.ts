import * as THREE from 'three';

export interface SkyDomeRig {
  mesh: THREE.Mesh;
  cloudSea: THREE.Mesh;
  material: THREE.ShaderMaterial;
  cloudMaterial: THREE.ShaderMaterial;
  update: (
    time: number,
    playerPos: THREE.Vector3,
    topColor: THREE.Color,
    horizonColor: THREE.Color,
    sunColor: THREE.Color,
    sunDir: THREE.Vector3,
    starVisibility: number,
    spaceMix: number,
    cloudOpacity: number,
    brightnessScale: number
  ) => void;
  dispose: () => void;
}

export function createSkyAndCloudSea(): SkyDomeRig {
  const skyGeo = new THREE.SphereGeometry(800, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color('#2b3e58') },
      uHorizonColor: { value: new THREE.Color('#e8a86b') },
      uSunColor: { value: new THREE.Color('#ffd49c') },
      uSunDir: { value: new THREE.Vector3(0.2, 0.3, -0.9).normalize() },
      uMoonDir: { value: new THREE.Vector3(-0.2, 0.35, -0.9).normalize() },
      uStarVisibility: { value: 0.1 },
      uSpaceMix: { value: 0.0 },
      uBrightnessScale: { value: 0.8 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform float uStarVisibility;
      uniform float uSpaceMix;
      uniform float uBrightnessScale;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float horizonCurve = pow(1.0 - max(0.0, dir.y), 2.15);
        vec3 sky = mix(uTopColor, uHorizonColor, horizonCurve);

        // Soft Slopwater-like atmospheric mist ribbon near the horizon
        float mistBand = exp(-pow((dir.y - 0.04) * 7.5, 2.0)) * (1.0 - uSpaceMix * 0.72);
        sky = mix(sky, mix(uHorizonColor, uSunColor, 0.35), mistBand * 0.34);

        // In Outer Space (uSpaceMix -> 1.0), replace lower horizon glow with deep void & astral nebula
        float cloudFade = 1.0 - uSpaceMix * 0.85;
        vec2 cloudUv = dir.xz / (abs(dir.y) + 0.28) * 1.4 + vec2(uTime * 0.008, uTime * 0.004);
        float cloud = noise(cloudUv * 2.2) * 0.6 + noise(cloudUv * 4.8) * 0.4;
        float cloudBand = smoothstep(0.52, 0.85, cloud) * smoothstep(0.02, 0.35, dir.y) * 0.25 * cloudFade;
        sky = mix(sky, mix(uHorizonColor, uSunColor, 0.5), cloudBand);

        // Cosmic Nebula Ribbon across the full 360-degree sphere in Outer Space
        if (uSpaceMix > 0.01) {
          vec2 nebUv = vec2(atan(dir.z, dir.x) * 1.8, dir.y * 3.2) + vec2(uTime * 0.003, 0.0);
          float neb = noise(nebUv * 2.1) * 0.55 + noise(nebUv * 4.4 + 2.3) * 0.45;
          float bandMask = exp(-pow((dir.y - 0.15 * sin(dir.x * 2.4)) * 2.5, 2.0));
          vec3 nebColA = vec3(0.16, 0.34, 0.68);
          vec3 nebColB = vec3(0.52, 0.18, 0.48);
          vec3 nebCol = mix(nebColA, nebColB, smoothstep(0.32, 0.78, neb));
          sky += nebCol * smoothstep(0.32, 0.82, neb) * bandMask * uSpaceMix * 0.85 * uBrightnessScale;
        }

        // Sun / Astral Star Disc & Mie atmospheric bloom (scaled cleanly for SDR vs HDR)
        float sunVis = smoothstep(-0.08, 0.1, uSunDir.y);
        float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
        float sunHalo = (pow(sunDot, 7.0) * 0.32 + pow(sunDot, 64.0) * 0.68) * uBrightnessScale * (1.0 - uSpaceMix * 0.35) * sunVis;
        float sunDisc = smoothstep(0.9965, 0.9992, sunDot) * 1.45 * uBrightnessScale * sunVis;
        sky += uSunColor * (sunHalo + sunDisc);

        // Silver Moon Disc & pale indigo corona opposite the sun arc during night & twilight
        float moonVis = smoothstep(-0.04, 0.16, uMoonDir.y) * smoothstep(0.05, 0.45, uStarVisibility);
        if (moonVis > 0.01) {
          float moonDot = max(0.0, dot(dir, normalize(uMoonDir)));
          float moonHalo = (pow(moonDot, 10.0) * 0.24 + pow(moonDot, 80.0) * 0.55) * moonVis * uBrightnessScale;
          float moonDisc = smoothstep(0.9968, 0.9988, moonDot) * 1.28 * moonVis * uBrightnessScale;
          sky += vec3(0.84, 0.91, 1.0) * (moonHalo + moonDisc);
        }

        // Stars visible above horizon (and everywhere in 360-degree outer space!)
        float minY = mix(0.02, -0.95, uSpaceMix);
        if (uStarVisibility > 0.01 && dir.y > minY) {
          vec2 sphereUv = vec2(atan(dir.z, dir.x) * 48.0, asin(clamp(dir.y, -0.99, 0.99)) * 48.0);
          vec2 cell = sphereUv * 3.4;
          vec2 starGrid = floor(cell);
          vec2 starLocal = fract(cell) - 0.5;
          float starSeed = hash(starGrid);
          float twinkle = 0.68 + 0.32 * sin(uTime * 2.5 + starSeed * 40.0);
          float density = mix(0.986, 0.962, uSpaceMix);
          float starExists = step(density, starSeed);
          vec2 jitter = (vec2(hash(starGrid + 13.7), hash(starGrid + 71.3)) - 0.5) * 0.45;
          float dStar = length(starLocal - jitter);
          float pinPoint = smoothstep(0.26, 0.02, dStar) * starExists * twinkle;
          vec3 starCol = mix(vec3(0.88, 0.94, 1.0), vec3(1.0, 0.86, 0.68), fract(starSeed * 31.7));
          sky += starCol * pinPoint * uStarVisibility * (1.5 + uSpaceMix * 0.85) * uBrightnessScale;
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(skyGeo, skyMat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  // Endless Sea of Clouds below the Divine Apex & upper cosmic transition
  const cloudGeo = new THREE.PlaneGeometry(1600, 1600, 1, 1);
  cloudGeo.rotateX(-Math.PI / 2);
  const cloudMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color('#fce8c8') },
      uColorB: { value: new THREE.Color('#7f94b8') },
      uOpacity: { value: 0.72 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vWorldXZ;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldXZ = wp.xz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      varying vec2 vWorldXZ;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 uv = vWorldXZ * 0.014 + vec2(uTime * 0.02, -uTime * 0.012);
        float f = noise(uv) * 0.55 + noise(uv * 2.3 + 4.1) * 0.3 + noise(uv * 5.1) * 0.15;
        float distFade = 1.0 - smoothstep(260.0, 680.0, length(vWorldXZ - vec2(0.0, -560.0)));
        float alpha = smoothstep(0.32, 0.78, f) * uOpacity * distFade;
        vec3 col = mix(uColorB, uColorA, smoothstep(0.4, 0.82, f));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const cloudSea = new THREE.Mesh(cloudGeo, cloudMat);
  cloudSea.position.set(0, 76.0, -640);
  cloudSea.renderOrder = 2;

  return {
    mesh,
    cloudSea,
    material: skyMat,
    cloudMaterial: cloudMat,
    update: (
      time,
      playerPos,
      topColor,
      horizonColor,
      sunColor,
      sunDir,
      starVisibility,
      spaceMix,
      cloudOpacity,
      brightnessScale
    ) => {
      mesh.position.copy(playerPos);
      skyMat.uniforms.uTime.value = time;
      skyMat.uniforms.uTopColor.value.copy(topColor);
      skyMat.uniforms.uHorizonColor.value.copy(horizonColor);
      skyMat.uniforms.uSunColor.value.copy(sunColor);
      skyMat.uniforms.uSunDir.value.copy(sunDir).normalize();
      skyMat.uniforms.uMoonDir.value.set(-sunDir.x, -sunDir.y, sunDir.z).normalize();
      skyMat.uniforms.uStarVisibility.value = starVisibility;
      skyMat.uniforms.uSpaceMix.value = spaceMix;
      skyMat.uniforms.uBrightnessScale.value = brightnessScale;

      cloudMat.uniforms.uTime.value = time;
      cloudMat.uniforms.uColorA.value.copy(horizonColor).lerp(new THREE.Color('#fff5df'), 0.45);
      cloudMat.uniforms.uColorB.value.copy(topColor).lerp(horizonColor, 0.35);
      cloudMat.uniforms.uOpacity.value = cloudOpacity;
      cloudSea.visible = cloudOpacity > 0.02;
    },
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
    },
  };
}
