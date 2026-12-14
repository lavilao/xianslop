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
    cloudOpacity: number,
    brightnessScale: number
  ) => void;
  dispose: () => void;
}

export function createSkyAndCloudSea(): SkyDomeRig {
  const skyGeo = new THREE.SphereGeometry(520, 32, 24);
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
      uStarVisibility: { value: 0.1 },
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
      uniform float uStarVisibility;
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
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        float horizonCurve = pow(1.0 - max(0.0, dir.y), 2.4);
        vec3 sky = mix(uTopColor, uHorizonColor, horizonCurve);

        // Soft drifting celestial cloud bands
        vec2 cloudUv = dir.xz / (abs(dir.y) + 0.28) * 1.4 + vec2(uTime * 0.008, uTime * 0.004);
        float cloud = noise(cloudUv * 2.2) * 0.6 + noise(cloudUv * 4.8) * 0.4;
        float cloudBand = smoothstep(0.52, 0.85, cloud) * smoothstep(0.02, 0.35, dir.y) * 0.25;
        sky = mix(sky, mix(uHorizonColor, uSunColor, 0.5), cloudBand);

        // Sun Disc & Mie atmospheric bloom (scaled cleanly for SDR vs HDR)
        float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
        float sunHalo = (pow(sunDot, 10.0) * 0.38 + pow(sunDot, 72.0) * 0.68) * uBrightnessScale;
        float sunDisc = smoothstep(0.9965, 0.9992, sunDot) * 1.45 * uBrightnessScale;
        sky += uSunColor * (sunHalo + sunDisc);

        // Stars & subtle nebula in Xuan and Divine skies
        if (uStarVisibility > 0.01 && dir.y > 0.02) {
          vec2 starGrid = floor(dir.xz / (dir.y + 0.35) * 95.0);
          float starSeed = hash(starGrid);
          float twinkle = 0.65 + 0.35 * sin(uTime * 2.5 + starSeed * 40.0);
          float star = step(0.992, starSeed) * twinkle * smoothstep(0.05, 0.3, dir.y);
          sky += vec3(0.95, 0.9, 1.0) * star * uStarVisibility * 1.6;
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(skyGeo, skyMat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  // Endless Sea of Clouds below the Immortal & Divine terraces (y ~ 38)
  const cloudGeo = new THREE.PlaneGeometry(700, 700, 1, 1);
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
        vec2 uv = vWorldXZ * 0.018 + vec2(uTime * 0.025, -uTime * 0.015);
        float f = noise(uv) * 0.55 + noise(uv * 2.3 + 4.1) * 0.3 + noise(uv * 5.1) * 0.15;
        float distFade = 1.0 - smoothstep(140.0, 340.0, length(vWorldXZ - vec2(0.0, -135.0)));
        float alpha = smoothstep(0.32, 0.78, f) * uOpacity * distFade;
        vec3 col = mix(uColorB, uColorA, smoothstep(0.4, 0.82, f));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const cloudSea = new THREE.Mesh(cloudGeo, cloudMat);
  cloudSea.position.set(0, 38.5, -155);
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
      cloudOpacity,
      brightnessScale
    ) => {
      mesh.position.copy(playerPos);
      skyMat.uniforms.uTime.value = time;
      skyMat.uniforms.uTopColor.value.copy(topColor);
      skyMat.uniforms.uHorizonColor.value.copy(horizonColor);
      skyMat.uniforms.uSunColor.value.copy(sunColor);
      skyMat.uniforms.uSunDir.value.copy(sunDir).normalize();
      skyMat.uniforms.uStarVisibility.value = starVisibility;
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
