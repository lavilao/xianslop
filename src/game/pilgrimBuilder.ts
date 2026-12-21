import * as THREE from 'three';
import { OrganicMeshBuilder, applyRimLitOrganicShader } from './organicGeo';
import type { ProceduralTextureSet } from './textures';

export interface PilgrimVisualRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  scarfMesh: THREE.Mesh;
  haloGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  update: (
    dt: number,
    elapsed: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    facingYaw: number,
    grounded: boolean,
    gliding: boolean,
    qiRatio: number,
    scarfSegments: number,
    realmIndex: number,
    cultivationStageIndex: number,
    groundYBelow: number,
    brightnessScale: number
  ) => void;
  dispose: () => void;
}

const MAX_SCARF_NODES = 22;

export function createPilgrimRig(textures: ProceduralTextureSet): PilgrimVisualRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const disposables: { dispose: () => void }[] = [];

  // 1. Flowing Layered Xianxia Hanfu Robe (pleated silhouette, bottom-center at y=0, rim-lit matte cloth)
  const robePts = [
    new THREE.Vector2(0.0, 0.02),
    new THREE.Vector2(0.64, 0.04),
    new THREE.Vector2(0.56, 0.28),
    new THREE.Vector2(0.45, 0.62),
    new THREE.Vector2(0.30, 1.06),
    new THREE.Vector2(0.35, 1.38),
    new THREE.Vector2(0.22, 1.56),
    new THREE.Vector2(0.0, 1.58),
  ];
  const robeGeo = new THREE.LatheGeometry(robePts, 24);
  // Subtle pleated drapery folds around the lower skirt
  const robePos = robeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < robePos.count; i++) {
    const px = robePos.getX(i);
    const py = robePos.getY(i);
    const pz = robePos.getZ(i);
    if (py < 1.05 && py > 0.04) {
      const ang = Math.atan2(pz, px);
      const fold = 1.0 + Math.sin(ang * 9) * 0.055 * (1.0 - py / 1.05);
      robePos.setXYZ(i, px * fold, py, pz * fold);
    }
  }
  robeGeo.computeVertexNormals();

  const robeMat = new THREE.MeshStandardMaterial({
    color: 0x9c2626,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });
  applyRimLitOrganicShader(robeMat, 0xffd79e, 0.36);
  const robeMesh = new THREE.Mesh(robeGeo, robeMat);
  robeMesh.castShadow = true;
  bodyGroup.add(robeMesh);
  disposables.push(robeGeo, robeMat);

  // 1b. Curved Flared Xianxia Wide Sleeves + Ivory Trim Cuffs
  const sleevesBuilder = new OrganicMeshBuilder();
  for (const sx of [-1, 1]) {
    sleevesBuilder.addTube(
      [
        new THREE.Vector3(sx * 0.26, 1.38, 0.0),
        new THREE.Vector3(sx * 0.48, 1.12, 0.08),
        new THREE.Vector3(sx * 0.56, 0.82, 0.16),
      ],
      (t) => 0.11 + t * 0.12,
      (t, _a, out) => out.setHex(t > 0.78 ? 0xf2e3c6 : 0xffffff),
      8
    );
  }
  const sleevesGeo = sleevesBuilder.build();
  const sleevesMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: 0x9c2626,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });
  applyRimLitOrganicShader(sleevesMat, 0xffd79e, 0.34);
  const sleevesMesh = new THREE.Mesh(sleevesGeo, sleevesMat);
  sleevesMesh.castShadow = true;
  bodyGroup.add(sleevesMesh);
  disposables.push(sleevesGeo, sleevesMat);

  // 2. Woven Gold Waist Sash & Hanging Jade Pendant Ribbon
  const sashGeo = new THREE.CylinderGeometry(0.315, 0.335, 0.22, 18);
  const sashMat = new THREE.MeshStandardMaterial({
    color: 0xe2c275,
    roughness: 0.55,
    metalness: 0.38,
    envMapIntensity: 0.36,
  });
  const sashMesh = new THREE.Mesh(sashGeo, sashMat);
  sashMesh.position.y = 1.07;
  bodyGroup.add(sashMesh);

  // Diagonal Jiaoling cross-collar golden trim & flowing front pendant ribbon
  const trimBuilder = new OrganicMeshBuilder();
  trimBuilder.addTube(
    [
      new THREE.Vector3(-0.18, 1.54, 0.18),
      new THREE.Vector3(0.04, 1.32, 0.31),
      new THREE.Vector3(0.14, 1.12, 0.31),
    ],
    () => 0.038,
    (_t, _a, out) => out.setHex(0xe8ca7d),
    6
  );
  trimBuilder.addTube(
    [
      new THREE.Vector3(0.18, 1.54, 0.18),
      new THREE.Vector3(-0.02, 1.33, 0.30),
    ],
    () => 0.036,
    (_t, _a, out) => out.setHex(0xf3e8d2),
    6
  );
  trimBuilder.addCurvedRibOrBlade(
    [
      new THREE.Vector3(0.0, 1.04, 0.34),
      new THREE.Vector3(0.0, 0.62, 0.44),
      new THREE.Vector3(0.0, 0.24, 0.52),
    ],
    (t) => 0.08 + t * 0.04,
    () => 0.02,
    new THREE.Vector3(0, 0, 1),
    (t, out) => out.setHex(0xf2e3c6).lerp(new THREE.Color(0xdcb464), t)
  );
  const trimGeo = trimBuilder.build();
  const trimMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.18,
    envMapIntensity: 0.25,
  });
  bodyGroup.add(new THREE.Mesh(trimGeo, trimMat));
  disposables.push(sashGeo, sashMat, trimGeo, trimMat);

  // 3. Ivory Shoulder Shawl / Yun-Jian Cloud Collar Mantle
  const mantleGeo = new THREE.CylinderGeometry(0.24, 0.52, 0.38, 20, 1, true);
  const mantleMat = new THREE.MeshStandardMaterial({
    color: 0xf2e7d3,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.16,
    side: THREE.DoubleSide,
  });
  applyRimLitOrganicShader(mantleMat, 0x9efbe6, 0.28);
  const mantleMesh = new THREE.Mesh(mantleGeo, mantleMat);
  mantleMesh.position.y = 1.44;
  bodyGroup.add(mantleMesh);
  disposables.push(mantleGeo, mantleMat);

  // 4. Serene Draped Collar, Tucked Hair & Soft Shaded Visage Silhouette (eliminates black void gap)
  const collarGeo = new THREE.CylinderGeometry(0.18, 0.26, 0.26, 14);
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xdfd0ba,
    roughness: 0.85,
    metalness: 0.0,
    envMapIntensity: 0.15,
  });
  const collarMesh = new THREE.Mesh(collarGeo, collarMat);
  collarMesh.position.y = 1.62;
  bodyGroup.add(collarMesh);

  const headGeo = new THREE.SphereGeometry(0.19, 14, 12);
  const headMat = new THREE.MeshStandardMaterial({
    color: 0x3b3145,
    roughness: 0.82,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  const headMesh = new THREE.Mesh(headGeo, headMat);
  headMesh.position.y = 1.75;
  bodyGroup.add(headMesh);
  disposables.push(collarGeo, collarMat, headGeo, headMat);

  // 5. Iconic Woven Douli Hat + Flowing Semi-Translucent Silk Weimao Veil
  const hatPts = [
    new THREE.Vector2(0.0, 0.30),
    new THREE.Vector2(0.19, 0.24),
    new THREE.Vector2(0.47, 0.09),
    new THREE.Vector2(0.68, 0.0),
    new THREE.Vector2(0.66, -0.02),
    new THREE.Vector2(0.0, 0.22),
  ];
  const hatGeo = new THREE.LatheGeometry(hatPts, 22);
  const hatMat = new THREE.MeshStandardMaterial({
    color: 0xd9b87c,
    map: textures.woodMap,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.14,
    side: THREE.DoubleSide,
  });
  const hatMesh = new THREE.Mesh(hatGeo, hatMat);
  hatMesh.position.y = 1.82;
  hatMesh.castShadow = true;
  bodyGroup.add(hatMesh);

  // Woven concentric bamboo brim rim & golden hairpin finial atop the douli hat
  const rimRingGeo = new THREE.TorusGeometry(0.665, 0.014, 6, 36);
  rimRingGeo.rotateX(Math.PI * 0.5);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x8f6b36, roughness: 0.85, metalness: 0.12 });
  const rimRing = new THREE.Mesh(rimRingGeo, rimMat);
  rimRing.position.y = 1.82;
  bodyGroup.add(rimRing);

  const midRingGeo = new THREE.TorusGeometry(0.41, 0.01, 6, 28);
  midRingGeo.rotateX(Math.PI * 0.5);
  const midRing = new THREE.Mesh(midRingGeo, rimMat);
  midRing.position.y = 1.94;
  bodyGroup.add(midRing);

  const finialGeo = new THREE.ConeGeometry(0.055, 0.14, 8);
  const finialMat = new THREE.MeshStandardMaterial({ color: 0xe8c468, roughness: 0.35, metalness: 0.65 });
  const finial = new THREE.Mesh(finialGeo, finialMat);
  finial.position.y = 2.15;
  bodyGroup.add(finial);
  disposables.push(rimRingGeo, rimMat, midRingGeo, finialGeo, finialMat);

  // Translucent silk Weimao curtain hanging gracefully from hat rim down past shoulders
  const veilGeo = new THREE.CylinderGeometry(0.63, 0.56, 0.42, 22, 1, true);
  const veilMat = new THREE.MeshStandardMaterial({
    color: 0xf6ebd6,
    roughness: 0.86,
    metalness: 0.0,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  applyRimLitOrganicShader(veilMat, 0xffe2a8, 0.28);
  const veilMesh = new THREE.Mesh(veilGeo, veilMat);
  veilMesh.position.y = 1.62;
  bodyGroup.add(veilMesh);
  disposables.push(hatGeo, hatMat, veilGeo, veilMat);

  // 6. Waist Spirit Jade Lantern + carved jade Yupei pendant disc
  const lanternGeo = new THREE.OctahedronGeometry(0.13, 0);
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0x9efbe6,
    emissive: new THREE.Color(0x4cf7cf),
    emissiveIntensity: 1.05,
    roughness: 0.3,
  });
  const lanternMesh = new THREE.Mesh(lanternGeo, lanternMat);
  lanternMesh.position.set(0.35, 1.05, 0.12);
  bodyGroup.add(lanternMesh);

  const yupeiGeo = new THREE.TorusGeometry(0.085, 0.024, 6, 18);
  const yupeiMesh = new THREE.Mesh(yupeiGeo, lanternMat);
  yupeiMesh.position.set(-0.34, 0.92, 0.14);
  bodyGroup.add(yupeiMesh);
  disposables.push(lanternGeo, lanternMat, yupeiGeo);

  const playerLight = new THREE.PointLight(0x9efbe6, 0.85, 14, 1.8);
  playerLight.position.set(0, 1.6, 0);
  root.add(playerLight);

  // 7. Cultivation Breakthrough Aura: Orbiting Golden Core (stage >= 2) & Delicate Feitian Back-Halo (stage >= 3)
  const haloGroup = new THREE.Group();
  haloGroup.position.set(0, 1.36, 0.36);
  const haloRingGeo = new THREE.TorusGeometry(0.36, 0.015, 8, 36);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffd982,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloRing = new THREE.Mesh(haloRingGeo, haloMat);
  haloGroup.add(haloRing);

  const goldenCoreGeo = new THREE.OctahedronGeometry(0.11, 1);
  const goldenCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffd86b,
    transparent: true,
    opacity: 0.0,
  });
  const goldenCoreMesh = new THREE.Mesh(goldenCoreGeo, goldenCoreMat);
  goldenCoreMesh.position.set(-0.46, -0.2, 0.15);
  haloGroup.add(goldenCoreMesh);

  bodyGroup.add(haloGroup);
  disposables.push(haloRingGeo, haloMat, goldenCoreGeo, goldenCoreMat);

  // 8. Ground Contact Shadow Disc
  const csGeo = new THREE.CircleGeometry(0.85, 20);
  csGeo.rotateX(-Math.PI / 2);
  const csMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });
  const contactShadow = new THREE.Mesh(csGeo, csMat);
  disposables.push(csGeo, csMat);

  // 9. Animated World-Space Spirit Scarf Ribbon (Diegetic Qi Meter with Xianxia Cloud Runes)
  const scarfNodes: THREE.Vector3[] = [];
  for (let i = 0; i < MAX_SCARF_NODES; i++) {
    scarfNodes.push(new THREE.Vector3(0, 1.4, 176 + i * 0.2));
  }
  const scarfVerts = new Float32Array(MAX_SCARF_NODES * 2 * 3);
  const scarfUvs = new Float32Array(MAX_SCARF_NODES * 2 * 2);
  const scarfIndices: number[] = [];
  for (let i = 0; i < MAX_SCARF_NODES; i++) {
    const v = i / (MAX_SCARF_NODES - 1);
    scarfUvs[i * 4] = 0;
    scarfUvs[i * 4 + 1] = v;
    scarfUvs[i * 4 + 2] = 1;
    scarfUvs[i * 4 + 3] = v;
    if (i < MAX_SCARF_NODES - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      scarfIndices.push(a, c, b, b, c, d);
    }
  }
  const scarfGeo = new THREE.BufferGeometry();
  scarfGeo.setAttribute('position', new THREE.BufferAttribute(scarfVerts, 3));
  scarfGeo.setAttribute('uv', new THREE.BufferAttribute(scarfUvs, 2));
  scarfGeo.setIndex(scarfIndices);

  const scarfMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uColorBase: { value: new THREE.Color(0x8e2226) },
      uColorTrim: { value: new THREE.Color(0xe3bd6b) },
      uColorGlow: { value: new THREE.Color(0x7ef9e0) },
      uQiRatio: { value: 1.0 },
      uActiveFrac: { value: 0.3 },
      uBrightnessScale: { value: 0.8 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorBase;
      uniform vec3 uColorTrim;
      uniform vec3 uColorGlow;
      uniform float uQiRatio;
      uniform float uActiveFrac;
      uniform float uBrightnessScale;
      varying vec2 vUv;
      void main() {
        if (vUv.y > uActiveFrac) discard;
        float normY = vUv.y / max(0.05, uActiveFrac);
        float edge = 1.0 - abs(vUv.x - 0.5) * 2.0;

        // Gold border trim along left/right ribbon edges
        float borderBand = smoothstep(0.14, 0.24, edge);
        // Embroidered Xianxia cloud-rune diamond segments along the scarf length
        float segWave = abs(sin(normY * 26.0)) * cos((vUv.x - 0.5) * 8.0);
        float runeSigil = smoothstep(0.45, 0.78, segWave);

        // Diegetic Qi fullness: illuminated from shoulder (normY=0) out to uQiRatio
        float qiLit = smoothstep(uQiRatio + 0.08, uQiRatio - 0.08, normY);
        float pulse = 0.85 + 0.15 * sin(uTime * 3.2 - normY * 10.0);

        vec3 cloth = mix(uColorTrim, uColorBase, borderBand);
        vec3 litColor = mix(cloth, uColorGlow * (1.28 * uBrightnessScale), qiLit * (0.42 + 0.55 * runeSigil) * pulse);
        float alpha = smoothstep(1.0, 0.82, normY) * (0.78 + 0.22 * edge);
        gl_FragColor = vec4(litColor, alpha);
      }
    `,
  });
  const scarfMesh = new THREE.Mesh(scarfGeo, scarfMat);
  scarfMesh.frustumCulled = false;
  disposables.push(scarfGeo, scarfMat);

  let prevGrounded = true;
  let scaleX = 1;
  let scaleY = 1;
  let strideAccum = 0;

  const _anchor = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _side = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);

  function update(
    dt: number,
    elapsed: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    facingYaw: number,
    grounded: boolean,
    gliding: boolean,
    qiRatio: number,
    scarfSegments: number,
    realmIndex: number,
    cultivationStageIndex: number,
    groundYBelow: number,
    brightnessScale: number
  ) {
    root.position.set(x, y, z);
    bodyGroup.rotation.y = facingYaw;

    // Squash & stretch on takeoff / landing
    if (prevGrounded && !grounded && vy > 3) {
      scaleX = 0.84;
      scaleY = 1.22;
    } else if (!prevGrounded && grounded) {
      scaleX = 1.24;
      scaleY = 0.78;
    }
    prevGrounded = grounded;

    const damp = 1 - Math.exp(-14 * dt);
    scaleX += (1 - scaleX) * damp;
    scaleY += (1 - scaleY) * damp;

    const speed = Math.hypot(vx, vz);
    if (grounded && speed > 0.5) {
      strideAccum += speed * dt * 2.1;
    }
    const walkBob = grounded && speed > 0.5 ? Math.abs(Math.sin(strideAccum)) * 0.09 : 0;
    const glideFloat = gliding ? Math.sin(elapsed * 5.0) * 0.08 : 0;

    bodyGroup.position.y = walkBob + glideFloat;
    bodyGroup.scale.set(scaleX, scaleY, scaleX);

    // Subtle forward lean when running or gliding
    const leanTarget = gliding ? -0.26 : Math.min(0.18, speed * 0.015);
    bodyGroup.rotation.x += (leanTarget - bodyGroup.rotation.x) * damp;

    // Contact shadow stays pinned to floor height beneath pilgrim
    const heightAboveGround = Math.max(0, y - groundYBelow);
    contactShadow.position.set(x, groundYBelow + 0.03, z);
    const shadowScale = Math.max(0.35, 1.0 - heightAboveGround * 0.08);
    contactShadow.scale.setScalar(shadowScale);
    csMat.opacity = Math.max(0.1, 0.52 - heightAboveGround * 0.05);

    // Waist lantern & cultivation aura evolution (Golden Core -> Nascent Soul -> Dao Integration)
    lanternMesh.rotation.y = elapsed * 2.4;
    if (cultivationStageIndex >= 2) {
      goldenCoreMat.opacity = 0.85 * brightnessScale;
      goldenCoreMesh.position.set(
        Math.cos(elapsed * 2.2) * 0.52,
        -0.18 + Math.sin(elapsed * 3.1) * 0.08,
        Math.sin(elapsed * 2.2) * 0.52
      );
      goldenCoreMesh.rotation.y = elapsed * 3.0;
    } else {
      goldenCoreMat.opacity = 0;
    }

    if (cultivationStageIndex >= 3 || realmIndex >= 3) {
      haloMat.opacity = (cultivationStageIndex >= 5 ? 0.72 : 0.42) * brightnessScale;
      haloRing.rotation.z = elapsed * 0.55;
      haloRing.scale.setScalar(0.85 + Math.min(0.35, cultivationStageIndex * 0.06));
    } else {
      haloMat.opacity = 0;
    }

    // Update world-space Spirit Scarf ribbon spring chain
    const activeNodes = Math.max(5, Math.min(MAX_SCARF_NODES, scarfSegments));
    _anchor.set(
      x + Math.sin(facingYaw) * 0.25,
      y + 1.42 + walkBob,
      z + Math.cos(facingYaw) * 0.25
    );
    if (scarfNodes[0].distanceToSquared(_anchor) > 100) {
      for (let i = 0; i < MAX_SCARF_NODES; i++) {
        scarfNodes[i].copy(_anchor);
      }
    } else {
      scarfNodes[0].copy(_anchor);
    }

    const segLen = 0.26;
    for (let i = 1; i < MAX_SCARF_NODES; i++) {
      const prev = scarfNodes[i - 1];
      const curr = scarfNodes[i];
      // Flutter in wind + trailing direction
      curr.y += Math.sin(elapsed * 5.5 - i * 0.65) * 0.018 + (gliding ? 0.012 : -0.008);
      curr.x += Math.cos(elapsed * 3.8 - i * 0.5) * 0.012;
      _dir.subVectors(curr, prev);
      const len = _dir.length();
      if (len > 0.0001) {
        _dir.divideScalar(len);
        curr.copy(prev).addScaledVector(_dir, segLen);
      }
    }

    const posAttr = scarfGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < MAX_SCARF_NODES; i++) {
      const node = scarfNodes[i];
      const next = scarfNodes[Math.min(MAX_SCARF_NODES - 1, i + 1)];
      const prev = scarfNodes[Math.max(0, i - 1)];
      _dir.subVectors(next, prev);
      if (_dir.lengthSq() < 0.0001) _dir.set(0, 0, 1);
      _side.crossVectors(_dir, _up).normalize();
      if (_side.lengthSq() < 0.0001) _side.set(1, 0, 0);

      const width = 0.22 * (1 - (i / MAX_SCARF_NODES) * 0.55);
      posAttr.setXYZ(i * 2, node.x - _side.x * width, node.y, node.z - _side.z * width);
      posAttr.setXYZ(i * 2 + 1, node.x + _side.x * width, node.y, node.z + _side.z * width);
    }
    posAttr.needsUpdate = true;

    scarfMat.uniforms.uTime.value = elapsed;
    scarfMat.uniforms.uQiRatio.value = qiRatio;
    scarfMat.uniforms.uActiveFrac.value = activeNodes / MAX_SCARF_NODES;
    scarfMat.uniforms.uBrightnessScale.value = brightnessScale;
    if (realmIndex === 4) {
      scarfMat.uniforms.uColorGlow.value.setHex(0xffe680);
    } else if (realmIndex === 2) {
      scarfMat.uniforms.uColorGlow.value.setHex(0x9ea8ff);
    } else {
      scarfMat.uniforms.uColorGlow.value.setHex(0x7ef9e0);
    }
  }

  return {
    root,
    bodyGroup,
    scarfMesh,
    haloGroup,
    contactShadow,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
