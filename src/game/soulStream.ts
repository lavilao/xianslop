import * as THREE from 'three';
import { REALMS, buildSoulStreamWaypoints, getRealmIndexAtZ } from './worldData';

export interface SoulStreamSystem {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  spawnBurst: (x: number, y: number, z: number, colorHex: number, count?: number) => void;
  triggerPulseWave: (x: number, y: number, z: number, colorHex: number) => void;
  update: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    pulseAge: number,
    brightnessScale: number
  ) => void;
  dispose: () => void;
}

const STREAM_PARTICLES = 2000;
const AMBIENT_MOTES = 260;
const BURST_POOL_SIZE = 160;

export function createSoulStreamSystem(): SoulStreamSystem {
  const group = new THREE.Group();

  // 1. Guiding Stream of Souls along the 5-Realm spline
  const rawPts = buildSoulStreamWaypoints();
  const curvePts = rawPts.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.5);

  // Soft spirit ribbon under the souls: a faint flowing thread that makes the
  // stream readable at a distance but fades out before it reaches the camera.
  const ribbonGeo = new THREE.TubeGeometry(curve, 420, 0.2, 5, false);
  {
    const pos = ribbonGeo.attributes.position as THREE.BufferAttribute;
    const ribbonCol = new Float32Array(pos.count * 3);
    const cA = new THREE.Color();
    const cB = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const cfg = REALMS[getRealmIndexAtZ(z)];
      cA.set(cfg.streamColorA);
      cB.set(cfg.streamColorB);
      cA.lerp(cB, 0.5 + 0.5 * Math.sin(z * 0.11));
      ribbonCol[i * 3] = cA.r;
      ribbonCol[i * 3 + 1] = cA.g;
      ribbonCol[i * 3 + 2] = cA.b;
    }
    ribbonGeo.setAttribute('color', new THREE.BufferAttribute(ribbonCol, 3));
  }
  const ribbonMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    uniforms: {
      uTime: { value: 0 },
      uBrightnessScale: { value: 0.8 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vColor;
      varying float vDepth;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBrightnessScale;
      varying vec3 vColor;
      varying float vDepth;
      void main() {
        float nearFade = smoothstep(5.0, 22.0, vDepth);
        float flow = 0.68 + 0.32 * sin(vDepth * 0.5 - uTime * 1.8);
        float alpha = 0.34 * nearFade * flow * uBrightnessScale;
        gl_FragColor = vec4(vColor * (0.9 * uBrightnessScale), alpha);
      }
    `,
  });
  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.frustumCulled = false;
  ribbonMesh.renderOrder = 2;
  group.add(ribbonMesh);

  // Flowing Soul Particles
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
    radiusArr[i] = 0.32 + ((i * 73) % 100) / 100 * 1.15;
    speedArr[i] = 0.0038 + ((i * 29) % 100) / 100 * 0.0028;
    sizes[i] = 0.58 + ((i * 41) % 100) / 100 * 1.0;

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
      uniform vec3 uPulseOrigin;
      uniform float uPulseAge;

      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float pulseDist = distance(position, uPulseOrigin);
        float waveRing = exp(-abs(pulseDist - uPulseAge * 26.0) * 0.22) * step(uPulseAge, 1.5);
        float flicker = 0.72 + 0.28 * sin(uTime * 3.0 + aPhase);
        float depth = max(0.5, -mvPosition.z);
        // Souls near the lens fade out so the stream glints at a distance
        // instead of crowding the centre of the frame.
        float nearFade = smoothstep(4.0, 18.0, depth);
        vAlpha = flicker * nearFade + waveRing * 0.6 * smoothstep(2.0, 8.0, depth);
        float distScale = 130.0 / max(6.0, depth);
        gl_PointSize = clamp(aSize * (1.0 + waveRing * 0.7) * distScale * uPixelRatio, 2.0, 12.0);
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
        float core = smoothstep(0.5, 0.0, d);
        float hot = smoothstep(0.22, 0.0, d);
        vec3 col = vColor * (1.0 * uBrightnessScale) + vec3(0.32 * uBrightnessScale) * hot;
        gl_FragColor = vec4(col, core * vAlpha * 0.85);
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
    moteOffsets[i * 3] = (((i * 97) % 100) / 100 - 0.5) * 68;
    moteOffsets[i * 3 + 1] = (((i * 53) % 100) / 100) * 18 - 2;
    moteOffsets[i * 3 + 2] = (((i * 131) % 100) / 100 - 0.5) * 76;
    moteCol[i * 3] = 0.9;
    moteCol[i * 3 + 1] = 0.95;
    moteCol[i * 3 + 2] = 0.85;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));
  // Create soft radial glow texture for PointsMaterial motes & bursts (no square pixels)
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 64;
  glowCanvas.height = 64;
  const gCtx = glowCanvas.getContext('2d')!;
  const radGrad = gCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
  radGrad.addColorStop(0, 'rgba(255,255,255,1)');
  radGrad.addColorStop(0.35, 'rgba(220,255,245,0.65)');
  radGrad.addColorStop(1, 'rgba(255,255,255,0)');
  gCtx.fillStyle = radGrad;
  gCtx.fillRect(0, 0, 64, 64);
  const softDiscTex = new THREE.CanvasTexture(glowCanvas);
  softDiscTex.colorSpace = THREE.SRGBColorSpace;

  const moteMat = new THREE.PointsMaterial({
    size: 0.32,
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

  // 3. Zero-GC Pooled Particle Burst Ring Buffer (jump/pulse/relic/dash sparks)
  const burstGeo = new THREE.BufferGeometry();
  const burstPos = new Float32Array(BURST_POOL_SIZE * 3);
  const burstVel = new Float32Array(BURST_POOL_SIZE * 3);
  const burstLife = new Float32Array(BURST_POOL_SIZE);
  const burstCol = new Float32Array(BURST_POOL_SIZE * 3);
  for (let i = 0; i < BURST_POOL_SIZE; i++) {
    burstPos[i * 3 + 1] = -9999;
    burstLife[i] = 0;
  }
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
  burstGeo.setAttribute('color', new THREE.BufferAttribute(burstCol, 3));
  const burstMat = new THREE.PointsMaterial({
    size: 0.75,
    map: softDiscTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const burstPoints = new THREE.Points(burstGeo, burstMat);
  burstPoints.frustumCulled = false;
  group.add(burstPoints);
  let burstCursor = 0;

  // 4. Expanding Ethereal Spirit Pulse Shockwave Ring (feathered radial wave)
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
        gl_FragColor = vec4(uColor * 1.3, alpha);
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
      burstCol[idx * 3] = spawnColor.r;
      burstCol[idx * 3 + 1] = spawnColor.g;
      burstCol[idx * 3 + 2] = spawnColor.b;
    }
    burstGeo.attributes.position.needsUpdate = true;
    burstGeo.attributes.color.needsUpdate = true;
  }

  function triggerPulseWave(x: number, y: number, z: number, colorHex: number) {
    streamMat.uniforms.uPulseOrigin.value.set(x, y + 1, z);
    streamMat.uniforms.uPulseAge.value = 0;
    pulseRing.position.set(x, y + 0.35, z);
    pulseRing.scale.setScalar(1);
    ringMat.uniforms.uColor.value.setHex(colorHex);
    ringMat.uniforms.uOpacity.value = 0.95;
    pulseRing.visible = true;
    activeRingTimer = 1.1;
    spawnBurst(x, y + 0.6, z, colorHex, 20);
  }

  function update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    _pulseAge: number,
    brightnessScale: number
  ) {
    streamMat.uniforms.uTime.value = elapsed;
    streamMat.uniforms.uPulseAge.value += dt;
    streamMat.uniforms.uBrightnessScale.value = brightnessScale;
    ribbonMat.uniforms.uTime.value = elapsed;
    ribbonMat.uniforms.uBrightnessScale.value = brightnessScale;

    // Advance Soul Stream particles along the spline
    const posAttr = streamGeo.attributes.position as THREE.BufferAttribute;
    const colAttr = streamGeo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < STREAM_PARTICLES; i++) {
      let t = progressArr[i] + speedArr[i] * dt;
      if (t >= 1) {
        t -= 1;
      }
      progressArr[i] = t;
      curve.getPointAt(t, tmpPos);
      const angle = elapsed * 1.45 + phaseArr[i] + t * 24.0;
      const rad = radiusArr[i] * (0.75 + 0.25 * Math.sin(elapsed * 0.9 + phaseArr[i]));
      const px = tmpPos.x + Math.cos(angle) * rad;
      const py = tmpPos.y + Math.sin(angle * 1.15) * rad * 0.55;
      const pz = tmpPos.z;
      posAttr.setXYZ(i, px, py, pz);

      const rIdx = getRealmIndexAtZ(pz);
      const cfg = REALMS[rIdx];
      tmpColA.set(cfg.streamColorA);
      tmpColB.set(cfg.streamColorB);
      tmpColA.lerp(tmpColB, 0.5 + 0.5 * Math.sin(phaseArr[i] + elapsed * 0.5));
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
      const driftX = Math.sin(elapsed * 0.35 + i) * 1.6;
      const driftY = Math.cos(elapsed * 0.45 + i * 0.7) * 1.2 + ((elapsed * 0.5 + i) % 6);
      mAttr.setXYZ(i, playerPos.x + ox + driftX, playerPos.y + oy + (driftY % 12), playerPos.z + oz);
      mColAttr.setXYZ(i, tmpColA.r, tmpColA.g, tmpColA.b);
    }
    mAttr.needsUpdate = true;
    mColAttr.needsUpdate = true;

    // Update pooled bursts
    let burstDirty = false;
    for (let i = 0; i < BURST_POOL_SIZE; i++) {
      if (burstLife[i] > 0) {
        burstLife[i] -= dt;
        burstPos[i * 3] += burstVel[i * 3] * dt;
        burstPos[i * 3 + 1] += burstVel[i * 3 + 1] * dt;
        burstPos[i * 3 + 2] += burstVel[i * 3 + 2] * dt;
        burstVel[i * 3 + 1] -= 6.5 * dt;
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
      ringMat.uniforms.uOpacity.value = (1 - progress) * 0.9;
      if (activeRingTimer <= 0) {
        pulseRing.visible = false;
      }
    }
  }

  return {
    group,
    curve,
    spawnBurst,
    triggerPulseWave,
    update,
    dispose: () => {
      ribbonGeo.dispose();
      ribbonMat.dispose();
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
