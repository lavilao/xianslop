import * as THREE from 'three';
import { REALMS, buildSoulStreamWaypoints, getRealmIndexAtZ, groundHeightAt } from './worldData';

export interface SoulStreamSystem {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  spawnBurst: (x: number, y: number, z: number, colorHex: number, count?: number) => void;
  spawnGuidingEcho: (fromX: number, fromY: number, fromZ: number, toX: number, toY: number, toZ: number) => void;
  triggerPulseWave: (x: number, y: number, z: number, colorHex: number) => void;
  update: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    pulseAge: number,
    brightnessScale: number
  ) => void;
  dispose: () => void;
}

const STREAM_PARTICLES = 1800;
const AMBIENT_MOTES = 420;
const BURST_POOL_SIZE = 180;

export function createSoulStreamSystem(): SoulStreamSystem {
  const group = new THREE.Group();

  // 1. Subtle Meandering Stream of Souls (zero solid tube/line — purely delicate drifting soul-wisps)
  const rawPts = buildSoulStreamWaypoints();
  const curvePts = rawPts.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.5);

  const streamGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(STREAM_PARTICLES * 3);
  const colors = new Float32Array(STREAM_PARTICLES * 3);
  const sizes = new Float32Array(STREAM_PARTICLES);
  const progressArr = new Float32Array(STREAM_PARTICLES);
  const phaseArr = new Float32Array(STREAM_PARTICLES);
  const radiusArr = new Float32Array(STREAM_PARTICLES);
  const speedArr = new Float32Array(STREAM_PARTICLES);

  const tmpPos = new THREE.Vector3();
  const tmpColA = new THREE.Color();
  const tmpColB = new THREE.Color();

  for (let i = 0; i < STREAM_PARTICLES; i++) {
    const t = i / STREAM_PARTICLES;
    progressArr[i] = t;
    phaseArr[i] = ((i * 1.6180339) % 1) * Math.PI * 2;
    // Wide, ethereal dispersion rather than a tight pipe
    radiusArr[i] = 1.6 + ((i * 73) % 100) / 100 * 4.4;
    speedArr[i] = 0.0022 + ((i * 29) % 100) / 100 * 0.0018;
    sizes[i] = 0.36 + ((i * 41) % 100) / 100 * 0.72;

    curve.getPointAt(t, tmpPos);
    positions[i * 3] = tmpPos.x;
    positions[i * 3 + 1] = tmpPos.y;
    positions[i * 3 + 2] = tmpPos.z;

    const rIdx = getRealmIndexAtZ(tmpPos.z);
    const cfg = REALMS[rIdx];
    tmpColA.set(cfg.streamColorA);
    tmpColB.set(cfg.streamColorB);
    tmpColA.lerp(tmpColB, (i % 7) / 6);
    colors[i * 3] = tmpColA.r;
    colors[i * 3 + 1] = tmpColA.g;
    colors[i * 3 + 2] = tmpColA.b;
  }

  streamGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  streamGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  streamGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  streamGeo.setAttribute('aPhase', new THREE.BufferAttribute(phaseArr, 1));

  const streamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uCameraPos: { value: new THREE.Vector3(0, 5, 558) },
      uPulseOrigin: { value: new THREE.Vector3(0, -100, 0) },
      uPulseAge: { value: 10 },
      uBrightnessScale: { value: 0.8 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform vec3 uCameraPos;
      uniform vec3 uPulseOrigin;
      uniform float uPulseAge;

      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float pulseDist = distance(position, uPulseOrigin);
        float waveRing = exp(-abs(pulseDist - uPulseAge * 28.0) * 0.18) * step(uPulseAge, 1.8);
        float camDist = distance(position, uCameraPos);
        // Keep wisps atmospheric in the mid-distance and fade gently near the camera
        float nearFade = smoothstep(5.5, 22.0, camDist);
        float flicker = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * 2.1 + aPhase));
        vAlpha = (0.34 * flicker + waveRing * 0.72) * nearFade;
        float distScale = 165.0 / max(4.0, -mvPosition.z);
        gl_PointSize = clamp(aSize * (1.0 + waveRing * 0.85) * distScale * uPixelRatio, 1.5, 20.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBrightnessScale;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float soft = pow(smoothstep(0.5, 0.0, d), 1.8);
        float hot = smoothstep(0.18, 0.0, d);
        vec3 col = vColor * (0.72 * uBrightnessScale) + vec3(0.28 * uBrightnessScale) * hot;
        gl_FragColor = vec4(col, soft * vAlpha * 0.56);
      }
    `,
  });

  const streamPoints = new THREE.Points(streamGeo, streamMat);
  streamPoints.frustumCulled = false;
  group.add(streamPoints);

  // 2. Ambient Floating Spirit Motes around the pilgrim
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(AMBIENT_MOTES * 3);
  const moteCol = new Float32Array(AMBIENT_MOTES * 3);
  const moteOffsets = new Float32Array(AMBIENT_MOTES * 3);
  for (let i = 0; i < AMBIENT_MOTES; i++) {
    moteOffsets[i * 3] = (((i * 97) % 100) / 100 - 0.5) * 74;
    moteOffsets[i * 3 + 1] = (((i * 53) % 100) / 100) * 20 - 1;
    moteOffsets[i * 3 + 2] = (((i * 131) % 100) / 100 - 0.5) * 82;
    moteCol[i * 3] = 0.88;
    moteCol[i * 3 + 1] = 0.95;
    moteCol[i * 3 + 2] = 0.86;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));

  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 64;
  glowCanvas.height = 64;
  const gCtx = glowCanvas.getContext('2d')!;
  const radGrad = gCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
  radGrad.addColorStop(0, 'rgba(255,255,255,1)');
  radGrad.addColorStop(0.32, 'rgba(220,255,245,0.55)');
  radGrad.addColorStop(1, 'rgba(255,255,255,0)');
  gCtx.fillStyle = radGrad;
  gCtx.fillRect(0, 0, 64, 64);
  const softDiscTex = new THREE.CanvasTexture(glowCanvas);
  softDiscTex.colorSpace = THREE.SRGBColorSpace;

  const moteMat = new THREE.PointsMaterial({
    size: 0.3,
    map: softDiscTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.frustumCulled = false;
  group.add(motePoints);

  // 3. Zero-GC Pooled Particle Burst & Guiding Echo Ring Buffer
  const burstGeo = new THREE.BufferGeometry();
  const burstPos = new Float32Array(BURST_POOL_SIZE * 3);
  const burstVel = new Float32Array(BURST_POOL_SIZE * 3);
  const burstLife = new Float32Array(BURST_POOL_SIZE);
  const burstGravity = new Float32Array(BURST_POOL_SIZE);
  const burstCol = new Float32Array(BURST_POOL_SIZE * 3);
  for (let i = 0; i < BURST_POOL_SIZE; i++) {
    burstPos[i * 3 + 1] = -9999;
    burstLife[i] = 0;
    burstGravity[i] = 6.5;
  }
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
  burstGeo.setAttribute('color', new THREE.BufferAttribute(burstCol, 3));
  const burstMat = new THREE.PointsMaterial({
    size: 0.34,
    map: softDiscTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const burstPoints = new THREE.Points(burstGeo, burstMat);
  burstPoints.frustumCulled = false;
  group.add(burstPoints);
  let burstCursor = 0;

  // 4. Expanding Ethereal Spirit Pulse Shockwave Ring
  const ringGeo = new THREE.PlaneGeometry(2.2, 2.2);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0x9efbe6) },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float ring = exp(-pow((d - 0.84) * 9.5, 2.0));
        float innerGlow = smoothstep(0.95, 0.35, d) * 0.14;
        float alpha = (ring + innerGlow) * uOpacity * smoothstep(1.0, 0.92, d);
        gl_FragColor = vec4(uColor * 1.2, alpha);
      }
    `,
  });
  const pulseRing = new THREE.Mesh(ringGeo, ringMat);
  pulseRing.visible = false;
  group.add(pulseRing);
  let activeRingTimer = 0;

  const spawnColor = new THREE.Color();

  function spawnBurst(x: number, y: number, z: number, colorHex: number, count = 14) {
    spawnColor.setHex(colorHex);
    for (let n = 0; n < count; n++) {
      const idx = burstCursor;
      burstCursor = (burstCursor + 1) % BURST_POOL_SIZE;
      const angle = (n / count) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 2.2 + Math.random() * 4.8;
      burstPos[idx * 3] = x;
      burstPos[idx * 3 + 1] = y + 0.4;
      burstPos[idx * 3 + 2] = z;
      burstVel[idx * 3] = Math.cos(angle) * spd;
      burstVel[idx * 3 + 1] = 1.6 + Math.random() * 4.5;
      burstVel[idx * 3 + 2] = Math.sin(angle) * spd;
      burstLife[idx] = 0.55 + Math.random() * 0.45;
      burstGravity[idx] = 6.5;
      burstCol[idx * 3] = spawnColor.r;
      burstCol[idx * 3 + 1] = spawnColor.g;
      burstCol[idx * 3 + 2] = spawnColor.b;
    }
    burstGeo.attributes.position.needsUpdate = true;
    burstGeo.attributes.color.needsUpdate = true;
  }

  function spawnGuidingEcho(fromX: number, fromY: number, fromZ: number, toX: number, toY: number, toZ: number) {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const dz = toZ - fromZ;
    const dist = Math.hypot(dx, dy, dz) || 1;
    const nx = dx / dist;
    const ny = dy / dist;
    const nz = dz / dist;

    spawnColor.setHex(0xffe799);
    const count = 10;
    for (let n = 0; n < count; n++) {
      const idx = burstCursor;
      burstCursor = (burstCursor + 1) % BURST_POOL_SIZE;
      const spd = 8.5 + n * 1.15;
      const spread = 0.75;
      burstPos[idx * 3] = fromX + nx * 1.4 + (Math.random() - 0.5) * spread;
      burstPos[idx * 3 + 1] = fromY + 1.5 + (Math.random() - 0.5) * 0.4;
      burstPos[idx * 3 + 2] = fromZ + nz * 1.4 + (Math.random() - 0.5) * spread;
      burstVel[idx * 3] = nx * spd;
      burstVel[idx * 3 + 1] = ny * spd * 0.45 + 2.2;
      burstVel[idx * 3 + 2] = nz * spd;
      burstLife[idx] = 1.25 + n * 0.08;
      burstGravity[idx] = 1.2;
      burstCol[idx * 3] = spawnColor.r;
      burstCol[idx * 3 + 1] = spawnColor.g;
      burstCol[idx * 3 + 2] = spawnColor.b;
    }
    burstGeo.attributes.position.needsUpdate = true;
    burstGeo.attributes.color.needsUpdate = true;
  }

  const _upAxis = new THREE.Vector3(0, 1, 0);
  const _slopeNormal = new THREE.Vector3();

  function triggerPulseWave(x: number, y: number, z: number, colorHex: number) {
    streamMat.uniforms.uPulseOrigin.value.set(x, y + 1, z);
    streamMat.uniforms.uPulseAge.value = 0;
    const hL = groundHeightAt(x - 1.5, z);
    const hR = groundHeightAt(x + 1.5, z);
    const hB = groundHeightAt(x, z - 1.5);
    const hF = groundHeightAt(x, z + 1.5);
    _slopeNormal.set(hL - hR, 3.0, hB - hF).normalize();
    pulseRing.quaternion.setFromUnitVectors(_upAxis, _slopeNormal);
    pulseRing.position.set(x, y + 0.55, z);
    pulseRing.scale.setScalar(1);
    ringMat.uniforms.uColor.value.setHex(colorHex);
    ringMat.uniforms.uOpacity.value = 0.88;
    pulseRing.visible = true;
    activeRingTimer = 1.1;
    spawnBurst(x, y + 0.6, z, colorHex, 18);
  }

  function update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    _pulseAge: number,
    brightnessScale: number
  ) {
    streamMat.uniforms.uTime.value = elapsed;
    streamMat.uniforms.uCameraPos.value.copy(cameraPos);
    streamMat.uniforms.uPulseAge.value += dt;
    streamMat.uniforms.uBrightnessScale.value = brightnessScale;

    // Advance Soul Stream particles gently along the weaving air current
    const posAttr = streamGeo.attributes.position as THREE.BufferAttribute;
    const colAttr = streamGeo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < STREAM_PARTICLES; i++) {
      let t = progressArr[i] + speedArr[i] * dt;
      if (t >= 1) {
        t -= 1;
      }
      progressArr[i] = t;
      curve.getPointAt(t, tmpPos);
      const angle = elapsed * 0.72 + phaseArr[i] + t * 18.0;
      const rad = radiusArr[i] * (0.72 + 0.28 * Math.sin(elapsed * 0.55 + phaseArr[i]));
      const px = tmpPos.x + Math.cos(angle) * rad;
      const py = tmpPos.y + Math.sin(angle * 0.85 + phaseArr[i]) * (rad * 0.42);
      const pz = tmpPos.z;
      posAttr.setXYZ(i, px, py, pz);

      const rIdx = getRealmIndexAtZ(pz);
      const cfg = REALMS[rIdx];
      tmpColA.set(cfg.streamColorA);
      tmpColB.set(cfg.streamColorB);
      tmpColA.lerp(tmpColB, 0.5 + 0.5 * Math.sin(phaseArr[i] + elapsed * 0.45));
      colAttr.setXYZ(i, tmpColA.r, tmpColA.g, tmpColA.b);
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;

    // Update ambient floating motes around player
    const mAttr = moteGeo.attributes.position as THREE.BufferAttribute;
    const mColAttr = moteGeo.attributes.color as THREE.BufferAttribute;
    const pRealm = REALMS[getRealmIndexAtZ(playerPos.z)];
    tmpColA.set(pRealm.streamColorA);
    for (let i = 0; i < AMBIENT_MOTES; i++) {
      const ox = moteOffsets[i * 3];
      const oy = moteOffsets[i * 3 + 1];
      const oz = moteOffsets[i * 3 + 2];
      const driftX = Math.sin(elapsed * 0.35 + i) * 1.8;
      const driftY = Math.cos(elapsed * 0.45 + i * 0.7) * 1.2 + ((elapsed * 0.45 + i) % 7);
      mAttr.setXYZ(i, playerPos.x + ox + driftX, playerPos.y + oy + (driftY % 12), playerPos.z + oz);
      mColAttr.setXYZ(i, tmpColA.r, tmpColA.g, tmpColA.b);
    }
    mAttr.needsUpdate = true;
    mColAttr.needsUpdate = true;

    // Update pooled bursts & guiding echoes
    let burstDirty = false;
    for (let i = 0; i < BURST_POOL_SIZE; i++) {
      if (burstLife[i] > 0) {
        burstLife[i] -= dt;
        burstPos[i * 3] += burstVel[i * 3] * dt;
        burstPos[i * 3 + 1] += burstVel[i * 3 + 1] * dt;
        burstPos[i * 3 + 2] += burstVel[i * 3 + 2] * dt;
        burstVel[i * 3 + 1] -= burstGravity[i] * dt;
        if (burstLife[i] <= 0) {
          burstPos[i * 3 + 1] = -9999;
        }
        burstDirty = true;
      }
    }
    if (burstDirty) {
      burstGeo.attributes.position.needsUpdate = true;
    }

    // Update expanding Spirit Pulse shockwave ring
    if (activeRingTimer > 0) {
      activeRingTimer -= dt;
      const progress = 1 - Math.max(0, activeRingTimer) / 1.1;
      const scale = 1 + progress * 11;
      pulseRing.scale.setScalar(scale);
      ringMat.uniforms.uOpacity.value = (1 - progress) * 0.85;
      if (activeRingTimer <= 0) {
        pulseRing.visible = false;
      }
    }
  }

  return {
    group,
    curve,
    spawnBurst,
    spawnGuidingEcho,
    triggerPulseWave,
    update,
    dispose: () => {
      streamGeo.dispose();
      streamMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      burstGeo.dispose();
      burstMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      softDiscTex.dispose();
    },
  };
}
