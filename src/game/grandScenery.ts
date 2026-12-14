import * as THREE from 'three';

/**
 * GrandScenery — the far horizon of the pilgrimage.
 *
 * Journey and Moonfall both sell *scale*: a small traveller against layered
 * ridges that dissolve into haze. The near world is built by worldBuilder,
 * but without a horizon the valleys read as a diorama. This module adds:
 *
 *   1. Three concentric mountain-ridge bands that always wrap the player,
 *      each uplit/hazed differently so the eye reads true distance.
 *   2. Pagoda and sword-monolith silhouettes standing on the ridges.
 *   3. Loose formations of cranes circling the far peaks (life at scale).
 *   4. A soft sun / moon disc sitting in the sky along the light direction.
 *
 * Everything is additive to the existing scene: no gameplay collision, no
 * dependency on worldData beyond the player position it is given.
 */

export interface GrandSceneryInput {
  elapsed: number;
  camera: THREE.Vector3;
  playerX: number;
  playerY: number;
  playerZ: number;
  haze: THREE.Color;
  ridge: THREE.Color;
  sunColor: THREE.Color;
  sunDir: THREE.Vector3;
  /** 1 = dust-and-stone horizon, 0 = open cosmos (layers fade out in space). */
  horizonStrength: number;
  brightness: number;
}

export interface GrandSceneryRig {
  group: THREE.Group;
  update: (input: GrandSceneryInput) => void;
  dispose: () => void;
}

interface RidgeLayerSpec {
  radius: number;
  bottomY: number;
  peak: number;
  seed: number;
  opacity: number;
  segments: number;
  /** 0 = far (pale), 1 = near (dark) */
  depth: number;
}

const RIDGE_LAYERS: RidgeLayerSpec[] = [
  { radius: 175, bottomY: -70, peak: 74, seed: 1.31, opacity: 0.96, segments: 240, depth: 1.0 },
  { radius: 265, bottomY: -80, peak: 126, seed: 4.77, opacity: 0.86, segments: 220, depth: 0.62 },
  { radius: 385, bottomY: -95, peak: 198, seed: 9.13, opacity: 0.72, segments: 200, depth: 0.32 },
  { radius: 560, bottomY: -120, peak: 300, seed: 13.41, opacity: 0.56, segments: 180, depth: 0.12 },
];

function ridgeNoise(a: number, seed: number): number {
  // Ridged sines raised to a power: rounded foothills with sharp karst peaks,
  // the way ink-painting mountains read, not smooth domes.
  const p1 = Math.pow(0.5 + 0.5 * Math.sin(a * 2.7 + seed), 2.4);
  const p2 = Math.pow(0.5 + 0.5 * Math.sin(a * 6.9 + seed * 2.3), 4.2);
  const p3 = Math.pow(0.5 + 0.5 * Math.sin(a * 15.7 + seed * 5.1), 7.0);
  const p4 = Math.pow(0.5 + 0.5 * Math.sin(a * 33.1 + seed * 8.7), 10.0);
  return 0.5 * p1 + 0.3 * p2 + 0.14 * p3 + 0.06 * p4;
}

function buildRidgeBand(spec: RidgeLayerSpec): THREE.BufferGeometry {
  const n = spec.segments;
  const positions: number[] = [];
  const uvs: number[] = [];
  const uvs2: number[] = [];
  const indices: number[] = [];

  // Two profile rings: an outer (far) ridge and an inner (near) ridge so each
  // band reads as a folded range instead of a single cardboard cut-out.
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = ridgeNoise(a, spec.seed);
    const sharp = Math.pow(rr, 1.15);
    const topY = spec.peak * (0.18 + 0.82 * sharp);
    const x = Math.cos(a) * spec.radius;
    const z = Math.sin(a) * spec.radius;

    positions.push(x, spec.bottomY, z);
    uvs.push(0, 0);
    uvs2.push(a, spec.bottomY);

    positions.push(x, topY, z);
    uvs.push(0, 1);
    uvs2.push(a, topY);
  }

  for (let i = 0; i < n; i++) {
    const base = i * 2;
    const a = base;
    const b = base + 1;
    const c = base + 2;
    const d = base + 3;
    // Face inward so the band is visible from inside the ring.
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aAngle', new THREE.Float32BufferAttribute(uvs2, 3));
  geo.setIndex(indices);
  return geo;
}

function makeRidgeMaterial(): THREE.ShaderMaterial {
  // Scene fog is deliberately NOT used here: at 200-560m it would swallow the
  // ranges completely. Distance is carried by the per-layer colour blend and
  // the vertical haze gradient instead, which keeps silhouettes readable.
  return new THREE.ShaderMaterial({
    fog: false,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: {
      uRidge: { value: new THREE.Color(0x2a2b33) },
      uHaze: { value: new THREE.Color(0xd9a87a) },
      uOpacity: { value: 1 },
      uRim: { value: new THREE.Color(0xffffff) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aAngle;
      varying vec2 vUv;
      varying vec3 vAngle;
      void main() {
        vUv = uv;
        vAngle = aAngle;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uRidge;
      uniform vec3 uHaze;
      uniform vec3 uRim;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vAngle;

      void main() {
        // Haze pools at the foot of the range, stone firms up toward the peaks.
        float heightMix = smoothstep(0.0, 0.3, vUv.y);
        vec3 col = mix(uHaze, uRidge, heightMix);
        // Light caught on the ridgeline.
        float crest = smoothstep(0.88, 1.0, vUv.y);
        col = mix(col, uRim, crest * 0.3);
        float alpha = uOpacity * smoothstep(0.02, 0.2, vUv.y);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
function makeSunTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.14, 'rgba(255,247,222,0.95)');
  g.addColorStop(0.34, 'rgba(255,214,150,0.34)');
  g.addColorStop(0.62, 'rgba(255,190,130,0.09)');
  g.addColorStop(1, 'rgba(255,180,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildPagodaSilhouette(tiers: number, spread: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshBasicMaterial({ color: 0x1b2030, fog: true });
  const roofMat = new THREE.MeshBasicMaterial({ color: 0x131826, fog: true, side: THREE.DoubleSide });

  const basePost = new THREE.Mesh(new THREE.BoxGeometry(spread * 0.9, spread * 0.5, spread * 0.9), bodyMat);
  basePost.position.y = spread * 0.25;
  g.add(basePost);

  for (let t = 0; t < tiers; t++) {
    const w = spread * (1.05 - t * (0.68 / tiers));
    const y = spread * 0.5 + t * spread * 0.42;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, spread * 0.3, w * 0.62), bodyMat);
    body.position.y = y;
    g.add(body);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.92, spread * 0.2, 4), roofMat);
    roof.position.y = y + spread * 0.24;
    roof.rotation.y = Math.PI / 4;
    roof.scale.z = 0.78;
    g.add(roof);
  }

  const spire = new THREE.Mesh(new THREE.ConeGeometry(spread * 0.09, spread * 0.55, 6), roofMat);
  spire.position.y = spread * 0.5 + tiers * spread * 0.42 + spread * 0.2;
  g.add(spire);
  return g;
}

function buildCrane(): { group: THREE.Group; left: THREE.Mesh; right: THREE.Mesh } {
  const mat = new THREE.MeshBasicMaterial({ color: 0x2b3348, fog: true, side: THREE.DoubleSide });
  const bodyGeo = new THREE.ConeGeometry(0.16, 1.5, 4);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, mat);

  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0,
    2.0, 0.28, -0.2,
    0.35, 0.02, 0.85,
  ], 3));
  wingGeo.computeVertexNormals();

  const left = new THREE.Mesh(wingGeo, mat);
  const right = new THREE.Mesh(wingGeo, mat);
  right.scale.x = -1;

  const group = new THREE.Group();
  group.add(body, left, right);
  return { group, left, right };
}

export function createGrandScenery(): GrandSceneryRig {
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;

  const ridgeSpecs = RIDGE_LAYERS;
  const ridgeMeshes: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; spec: RidgeLayerSpec }[] = [];

  for (const spec of ridgeSpecs) {
    const geo = buildRidgeBand(spec);
    const mat = makeRidgeMaterial();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -8;
    group.add(mesh);
    ridgeMeshes.push({ mesh, mat, spec });
  }

  // Pagodas and sword monoliths resting on the second band, rotated around.
  const landmarks = new THREE.Group();
  group.add(landmarks);

  const pagodaMat = new THREE.MeshBasicMaterial({ color: 0x161b29, fog: true });
  const pagodaRoofMat = new THREE.MeshBasicMaterial({ color: 0x101521, fog: true, side: THREE.DoubleSide });

  const pagodaSpots = [
    { angle: 0.62, radius: 250, scale: 1.0 },
    { angle: 2.35, radius: 268, scale: 1.35 },
    { angle: 4.05, radius: 238, scale: 0.8 },
    { angle: 5.42, radius: 262, scale: 1.15 },
  ];

  const pagodaGroup = new THREE.Group();
  for (const spot of pagodaSpots) {
    const pagoda = buildPagodaSilhouette(5, 7 * spot.scale);
    pagoda.position.set(
      Math.cos(spot.angle) * spot.radius,
      18 * spot.scale,
      Math.sin(spot.angle) * spot.radius
    );
    pagoda.rotation.y = -spot.angle;
    pagodaGroup.add(pagoda);
  }

  // Giant standing swords on the horizon: a signature xianxia image.
  const swordGroup = new THREE.Group();
  const swordSpots = [
    { angle: 1.5, radius: 210, height: 62 },
    { angle: 3.55, radius: 224, height: 84 },
    { angle: 4.95, radius: 205, height: 52 },
  ];
  for (const spot of swordSpots) {
    const blade = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(3.2, spot.height, 1.0), pagodaMat);
    shaft.position.y = spot.height / 2;
    blade.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(2.3, 9, 4), pagodaMat);
    tip.position.y = spot.height + 4.5;
    tip.rotation.y = Math.PI / 4;
    blade.add(tip);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(13, 1.5, 2.4), pagodaRoofMat);
    guard.position.y = spot.height * 0.08;
    blade.add(guard);
    blade.position.set(
      Math.cos(spot.angle) * spot.radius,
      -6,
      Math.sin(spot.angle) * spot.radius
    );
    blade.rotation.y = -spot.angle + 0.3;
    blade.rotation.z = Math.sin(spot.angle * 3.1) * 0.05;
    swordGroup.add(blade);
  }
  landmarks.add(pagodaGroup, swordGroup);

  // Crane formations
  const craneCount = 18;
  const cranes: ReturnType<typeof buildCrane>[] = [];
  const craneOrbit = new THREE.Group();
  for (let i = 0; i < craneCount; i++) {
    const crane = buildCrane();
    crane.group.scale.setScalar(1.4 + (i % 3) * 0.35);
    craneOrbit.add(crane.group);
    cranes.push(crane);
  }
  group.add(craneOrbit);

  // Sun / moon disc
  const sunTex = makeSunTexture();
  const sunMat = new THREE.SpriteMaterial({
    map: sunTex,
    color: 0xfff0d0,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const sunSprite = new THREE.Sprite(sunMat);
  sunSprite.scale.set(150, 150, 1);
  sunSprite.renderOrder = -20;
  group.add(sunSprite);

  const _sunPos = new THREE.Vector3();
  const _ridgeNear = new THREE.Color();
  const _ridgeFar = new THREE.Color();
  const _haze = new THREE.Color();
  const _rim = new THREE.Color();
  const _cranePos = new THREE.Vector3();

  function update(input: GrandSceneryInput): void {
    const { elapsed, camera, playerX, playerY, playerZ, haze, ridge, sunColor, sunDir, horizonStrength, brightness } = input;

    _ridgeNear.copy(ridge).multiplyScalar(0.9);
    _ridgeFar.copy(ridge).lerp(haze, 0.42);
    _haze.copy(_ridgeFar).lerp(haze, 0.55);
    _rim.copy(sunColor).multiplyScalar(0.9);

    // Ridge bands ride with the player so the horizon is endless, but they do
    // not climb with jumps: they track a smoothed ground height.
    const anchorY = playerY - 6;
    group.position.set(playerX, anchorY, playerZ);
    group.updateMatrix();

    const strength = Math.max(0, Math.min(1, horizonStrength));

    for (const entry of ridgeMeshes) {
      const { mesh, mat, spec } = entry;
      const depthMix = spec.depth;
      mat.uniforms.uRidge.value.copy(_ridgeFar).lerp(_ridgeNear, depthMix);
      mat.uniforms.uHaze.value.copy(haze).lerp(mat.uniforms.uRidge.value, 0.45);
      mat.uniforms.uRim.value.copy(_rim);
      mat.uniforms.uOpacity.value = spec.opacity * strength * brightness;
      mesh.visible = strength > 0.03;
    }

    landmarks.rotation.y = elapsed * 0.006;
    landmarks.visible = strength > 0.15;
    const landmarkOpacity = strength;
    pagodaMat.color.copy(_ridgeNear).multiplyScalar(0.55 * landmarkOpacity + 0.12);
    pagodaRoofMat.color.copy(_ridgeNear).multiplyScalar(0.4 * landmarkOpacity + 0.08);

    // Cranes: two loose flocks drifting on long orbits above the ranges.
    craneOrbit.rotation.y = elapsed * 0.05;
    for (let i = 0; i < cranes.length; i++) {
      const crane = cranes[i];
      const flock = i < 10 ? 0 : 1;
      const t = elapsed * (0.07 + flock * 0.013) + (i % 10) * 0.075 + flock * 2.1;
      const radius = 118 + flock * 74 + (i % 4) * 6;
      const height = 46 + flock * 26 + (i % 5) * 5.5;
      _cranePos.set(
        Math.cos(t) * radius + Math.sin(t * 0.7) * 8,
        height + Math.sin(t * 1.7 + i) * 3.2,
        Math.sin(t) * radius + Math.cos(t * 0.9) * 8
      );
      crane.group.position.copy(_cranePos);
      crane.group.rotation.y = -t + Math.PI * 0.5;
      const flap = Math.sin(elapsed * 5.2 + i * 0.9) * 0.55;
      crane.left.rotation.z = flap;
      crane.right.rotation.z = -flap;
      crane.group.visible = strength > 0.2;
    }

    // Sun disc pinned to the camera at a fixed sky direction.
    _sunPos.copy(sunDir).normalize().multiplyScalar(760).add(camera);
    sunSprite.position.copy(_sunPos).sub(group.position);
    sunMat.color.copy(sunColor);
    sunMat.opacity = 0.28 + 0.5 * strength;
  }

  return {
    group,
    update,
    dispose: () => {
      ridgeMeshes.forEach((entry) => {
        entry.mesh.geometry.dispose();
        entry.mat.dispose();
      });
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        mats.forEach((m) => m.dispose());
      });
      sunTex.dispose();
    },
  };
}
