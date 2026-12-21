import * as THREE from 'three';
import { groundHeightAt, pathCenterXAtZ } from './worldData';
import { WORLD_EVENTS, evaluateWorldEvent } from './worldEvents';

export interface WorldEventsSystem {
  group: THREE.Group;
  update: (
    elapsed: number,
    brightnessScale: number,
    playerX: number,
    playerZ: number,
    sealedChains?: THREE.Mesh[]
  ) => void;
  dispose: () => void;
}

/**
 * Phase 5 live rendering of 4 autonomous world events with visible persistent aftermath:
 * 1. Mortal Valley Evening River Lantern Procession (leaving drifting river lanterns)
 * 2. Spiritual Mountain Sect-Yao Boundary Array Flare (leaving glowing fissure ash ring)
 * 3. Xuan Abyssal Seal Surge (shaking peak chains + dark lightning pulse + cooling ember ring)
 * 4. Immortal Cosmos Astral Star-Fall (void meteors + glowing drifting star shards)
 */
export function buildWorldEventsSystem(): WorldEventsSystem {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const octGeo = new THREE.OctahedronGeometry(0.42, 0);
  const ringGeo = new THREE.RingGeometry(4.0, 6.2, 28);
  ringGeo.rotateX(-Math.PI * 0.5);
  const beamGeo = new THREE.CylinderGeometry(0.18, 0.42, 28, 8);
  disposables.push(octGeo, ringGeo, beamGeo);

  // 1. Mortal Lantern Procession (z=524 -> z=468 river)
  const lanternMat = new THREE.MeshBasicMaterial({
    color: 0xffd07d,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lanternGroup = new THREE.Group();
  const lanterns: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const l = new THREE.Mesh(octGeo, lanternMat);
    lanternGroup.add(l);
    lanterns.push(l);
  }
  group.add(lanternGroup);
  disposables.push(lanternMat);

  // 2. Spiritual Boundary Array Flare (z=142, x=cx-14)
  const clashDef = WORLD_EVENTS[1];
  const clashY = groundHeightAt(clashDef.anchorX, clashDef.anchorZ);
  const clashRingMat = new THREE.MeshBasicMaterial({
    color: 0x7ef9e0,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const clashRing = new THREE.Mesh(ringGeo, clashRingMat);
  clashRing.position.set(clashDef.anchorX, clashY + 0.35, clashDef.anchorZ);
  group.add(clashRing);

  const clashBeamMat = new THREE.MeshBasicMaterial({
    color: 0xff6b6b,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const clashBeam = new THREE.Mesh(beamGeo, clashBeamMat);
  clashBeam.position.set(clashDef.anchorX, clashY + 14, clashDef.anchorZ);
  group.add(clashBeam);
  disposables.push(clashRingMat, clashBeamMat);

  // 3. Xuan Abyssal Seal Surge (z=-222, x=cx-34)
  const sealDef = WORLD_EVENTS[2];
  const sealY = groundHeightAt(sealDef.anchorX, sealDef.anchorZ);
  const sealRingMat = new THREE.MeshBasicMaterial({
    color: 0xe6456e,
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sealRing = new THREE.Mesh(ringGeo, sealRingMat);
  sealRing.scale.setScalar(1.9);
  sealRing.position.set(sealDef.anchorX, sealY + 0.4, sealDef.anchorZ);
  group.add(sealRing);

  const sealBoltMat = new THREE.MeshBasicMaterial({
    color: 0xd9a8ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sealBolt = new THREE.Mesh(beamGeo, sealBoltMat);
  sealBolt.scale.set(0.65, 1.8, 0.65);
  sealBolt.position.set(sealDef.anchorX, sealY + 26, sealDef.anchorZ);
  group.add(sealBolt);
  disposables.push(sealRingMat, sealBoltMat);

  // 4. Immortal Cosmos Astral Star-Fall (z=-424)
  const starMat = new THREE.MeshBasicMaterial({
    color: 0xa6f2ff,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const meteorGeo = new THREE.CylinderGeometry(0.14, 0.55, 14, 6);
  meteorGeo.rotateZ(Math.PI * 0.34);
  const meteorGroup = new THREE.Group();
  const meteors: Array<{ m: THREE.Mesh; offset: number }> = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(meteorGeo, starMat);
    meteorGroup.add(m);
    meteors.push({ m, offset: i * 0.16 });
  }
  group.add(meteorGroup);
  disposables.push(starMat, meteorGeo);

  function update(
    elapsed: number,
    brightnessScale: number,
    playerX: number,
    playerZ: number,
    sealedChains?: THREE.Mesh[]
  ) {
    // 1. Mortal Lantern Procession
    const evM = evaluateWorldEvent(WORLD_EVENTS[0], elapsed, playerX, playerZ);
    lanternGroup.visible = evM.detailTier !== 'dormant';
    if (lanternGroup.visible) {
      const alpha = Math.max(evM.intensity, evM.aftermathIntensity * 0.65);
      lanternMat.opacity = alpha * 0.85 * brightnessScale;
      for (let i = 0; i < lanterns.length; i++) {
        const u = ((evM.cycleProgress * 1.15) + i * 0.08) % 1;
        const lz = 524 - u * 56;
        const lx = pathCenterXAtZ(lz) + (evM.phase === 'aftermath' ? 24 + i * 1.4 : Math.sin(u * Math.PI * 2 + i) * 6.5);
        lanterns[i].position.set(lx, groundHeightAt(lx, lz) + 1.8 + Math.sin(elapsed * 2 + i) * 0.45, lz);
        lanterns[i].scale.setScalar(0.55 + alpha * 0.65);
      }
    }

    // 2. Spiritual Boundary Array Flare
    const evS = evaluateWorldEvent(WORLD_EVENTS[1], elapsed, playerX, playerZ);
    clashRing.visible = evS.detailTier !== 'dormant';
    clashBeam.visible = evS.detailTier !== 'dormant';
    if (clashRing.visible) {
      const ringAlpha = Math.max(evS.intensity * 0.8, evS.aftermathIntensity * 0.55);
      clashRingMat.opacity = ringAlpha * 0.68 * brightnessScale;
      clashRing.scale.setScalar(1.0 + evS.intensity * 0.85);
      clashRing.rotation.z = elapsed * (0.25 + evS.intensity * 1.2);
      clashBeamMat.opacity = (evS.phase === 'peak' ? evS.intensity * 0.52 : evS.intensity * 0.14) * brightnessScale;
    }

    // 3. Xuan Abyssal Seal Surge
    const evX = evaluateWorldEvent(WORLD_EVENTS[2], elapsed, playerX, playerZ);
    sealRing.visible = evX.detailTier !== 'dormant';
    sealBolt.visible = evX.detailTier !== 'dormant';
    if (sealRing.visible) {
      sealRingMat.opacity = Math.max(evX.intensity, evX.aftermathIntensity * 0.6) * 0.55 * brightnessScale;
      sealRing.scale.setScalar(1.6 + evX.intensity * 1.1);
      const pulse = evX.phase === 'peak' ? Math.max(0, Math.sin(elapsed * 14)) : 0;
      sealBoltMat.opacity = pulse * 0.72 * brightnessScale;
      if (sealedChains) {
        for (let i = 0; i < sealedChains.length; i++) {
          sealedChains[i].position.y = Math.sin(elapsed * (3 + evX.intensity * 18) + i) * 0.08 * (0.15 + evX.intensity);
        }
      }
    }

    // 4. Immortal Cosmos Astral Star-Fall
    const evI = evaluateWorldEvent(WORLD_EVENTS[3], elapsed, playerX, playerZ);
    meteorGroup.visible = evI.detailTier !== 'dormant';
    if (meteorGroup.visible) {
      const mAlpha = Math.max(evI.intensity, evI.aftermathIntensity * 0.45);
      starMat.opacity = mAlpha * 0.82 * brightnessScale;
      const baseY = groundHeightAt(pathCenterXAtZ(-424), -424) + 38;
      for (let i = 0; i < meteors.length; i++) {
        const mt = (evI.cycleProgress * 1.8 + meteors[i].offset) % 1;
        meteors[i].m.position.set(
          -58 + mt * 120 + (i % 2 === 0 ? -12 : 12),
          baseY + 26 - mt * 48,
          -375 - i * 18
        );
      }
    }
  }

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
