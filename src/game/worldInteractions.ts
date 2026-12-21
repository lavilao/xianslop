import * as THREE from 'three';
import { groundHeightAt, pathCenterXAtZ } from './worldData';

export interface ChimeLanternNode {
  id: string;
  x: number;
  y: number;
  z: number;
  realmIndex: number;
  litTimer: number; // > 0 when glowing warmly after being awakened
  phase: number;
  group: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
}

export interface WorldInteractionsRig {
  group: THREE.Group;
  nodes: ChimeLanternNode[];
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    pulseWaveTimer: number,
    pulseChargeStrength: number,
    brightnessScale: number
  ) => { awakenedCount: number; upliftTriggered: boolean; lastPos: THREE.Vector3 };
  dispose: () => void;
}

interface LanternSpot {
  realmIndex: number;
  z: number;
  offsetX: number;
  liftY: number;
}

/**
 * Curated Journey-inspired floating Spirit Lantern / Singing Chime ribbons
 * placed along scenic sightlines, glide arcs, and ridge drops so jumping,
 * gliding, and singing [F] creates a flowing musical traversal loop.
 */
const LANTERN_SPOTS: LanternSpot[] = [
  // Mortal Valley — welcoming starter line right down the village avenue & archway!
  { realmIndex: 0, z: 536, offsetX: -0.2, liftY: 2.3 },
  { realmIndex: 0, z: 522, offsetX: 1.4, liftY: 2.8 },
  { realmIndex: 0, z: 506, offsetX: -1.6, liftY: 2.5 },
  { realmIndex: 0, z: 486, offsetX: 3.5, liftY: 3.0 },
  { realmIndex: 0, z: 468, offsetX: 15.0, liftY: 3.6 },
  { realmIndex: 0, z: 432, offsetX: -18.0, liftY: 3.2 },
  { realmIndex: 0, z: 392, offsetX: -12.0, liftY: 3.5 },
  { realmIndex: 0, z: 356, offsetX: -2.0, liftY: 3.2 },

  // Spiritual Mountain — soaring bamboo glide ribbon & cliff updraft chains
  { realmIndex: 1, z: 256, offsetX: 0.0, liftY: 3.4 },
  { realmIndex: 1, z: 234, offsetX: 4.5, liftY: 4.2 },
  { realmIndex: 1, z: 208, offsetX: -4.2, liftY: 4.6 },
  { realmIndex: 1, z: 182, offsetX: 10.5, liftY: 4.8 },
  { realmIndex: 1, z: 152, offsetX: 0.5, liftY: 3.8 },
  { realmIndex: 1, z: 118, offsetX: -6.5, liftY: 4.4 },
  { realmIndex: 1, z: 74, offsetX: 2.8, liftY: 4.0 },
  { realmIndex: 1, z: 34, offsetX: -1.5, liftY: 3.6 },

  // Xuan Abyss — solemn cyan soul-lantern path across the chasm ridge
  { realmIndex: 2, z: -28, offsetX: 1.5, liftY: 3.4 },
  { realmIndex: 2, z: -64, offsetX: 6.5, liftY: 3.8 },
  { realmIndex: 2, z: -102, offsetX: -5.5, liftY: 4.0 },
  { realmIndex: 2, z: -140, offsetX: -10.5, liftY: 3.6 },
  { realmIndex: 2, z: -186, offsetX: 8.5, liftY: 4.2 },
  { realmIndex: 2, z: -232, offsetX: -3.5, liftY: 3.8 },

  // Shattered Immortal Cosmos — star-bridge glide buoys between floating isles
  { realmIndex: 3, z: -318, offsetX: 0.0, liftY: 3.8 },
  { realmIndex: 3, z: -358, offsetX: 6.5, liftY: 4.6 },
  { realmIndex: 3, z: -404, offsetX: 14.0, liftY: 4.8 },
  { realmIndex: 3, z: -446, offsetX: 8.5, liftY: 4.6 },
  { realmIndex: 3, z: -492, offsetX: -2.0, liftY: 4.2 },
  { realmIndex: 3, z: -536, offsetX: 0.0, liftY: 4.0 },

  // Divine Apex — celestial chime processional leading to the ascension altar
  { realmIndex: 4, z: -618, offsetX: 0.0, liftY: 3.8 },
  { realmIndex: 4, z: -662, offsetX: 0.0, liftY: 4.2 },
  { realmIndex: 4, z: -718, offsetX: 0.0, liftY: 4.4 },
  { realmIndex: 4, z: -776, offsetX: 0.0, liftY: 4.6 },
];

export function buildWorldInteractions(): WorldInteractionsRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Sculpted floating silk palace lantern geometry (top & bottom brass caps + tassel + halo)
  const coreGeo = track(new THREE.OctahedronGeometry(0.42, 1));
  coreGeo.scale(0.88, 1.28, 0.88);
  const capGeo = track(new THREE.CylinderGeometry(0.32, 0.2, 0.14, 6));
  const tasselGeo = track(new THREE.ConeGeometry(0.08, 0.65, 6));
  tasselGeo.rotateX(Math.PI);
  const haloGeo = track(new THREE.TorusGeometry(0.95, 0.045, 6, 28));
  const ribbonGeo = track(new THREE.CylinderGeometry(0.025, 0.045, 1.45, 6));

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9ad57,
      roughness: 0.4,
      metalness: 0.65,
      envMapIntensity: 0.5,
    })
  );
  const crimsonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa6262a,
      roughness: 0.85,
      metalness: 0.0,
      envMapIntensity: 0.16,
    })
  );

  const nodes: ChimeLanternNode[] = [];
  const lastPos = new THREE.Vector3();

  LANTERN_SPOTS.forEach((spot, idx) => {
    const x = pathCenterXAtZ(spot.z) + spot.offsetX;
    const y = groundHeightAt(x, spot.z) + spot.liftY;
    const g = new THREE.Group();
    g.position.set(x, y, spot.z);

    const idleHex =
      spot.realmIndex === 2 ? 0x6ea8ff : spot.realmIndex === 4 ? 0xffe494 : 0x7ef9e0;
    const coreMat = track(
      new THREE.MeshStandardMaterial({
        color: idleHex,
        emissive: new THREE.Color(idleHex),
        emissiveIntensity: 0.68,
        roughness: 0.28,
        metalness: 0.1,
        transparent: true,
        opacity: 0.92,
      })
    );

    const core = new THREE.Mesh(coreGeo, coreMat);
    g.add(core);

    const topCap = new THREE.Mesh(capGeo, brassMat);
    topCap.position.y = 0.56;
    const botCap = new THREE.Mesh(capGeo, brassMat);
    botCap.position.y = -0.56;
    botCap.rotation.x = Math.PI;
    g.add(topCap, botCap);

    const tassel = new THREE.Mesh(tasselGeo, crimsonMat);
    tassel.position.y = -0.92;
    g.add(tassel);

    const ribbon = new THREE.Mesh(ribbonGeo, spot.realmIndex === 2 ? coreMat : crimsonMat);
    ribbon.position.y = -1.65;
    g.add(ribbon);

    const haloMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffe9a3,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.rotation.x = Math.PI * 0.5;
    g.add(haloMesh);

    group.add(g);
    nodes.push({
      id: `chime-${idx}`,
      x,
      y,
      z: spot.z,
      realmIndex: spot.realmIndex,
      litTimer: 0,
      phase: idx * 0.85,
      group: g,
      coreMat,
      haloMesh,
      haloMat,
    });
  });

  function update(
    dt: number,
    elapsed: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    pulseWaveTimer: number,
    pulseChargeStrength: number,
    brightnessScale: number
  ) {
    let awakenedCount = 0;
    let upliftTriggered = false;
    const pulseActive = pulseWaveTimer > 0.25;
    const triggerRadius = pulseActive ? 11.5 + pulseChargeStrength * 12.0 : 4.2;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      // Gentle bobbing hover & breeze spin
      const bob = Math.sin(elapsed * 1.45 + n.phase) * 0.24;
      n.group.position.y = n.y + bob;
      n.group.rotation.y = elapsed * 0.45 + n.phase;

      if (n.litTimer > 0) {
        n.litTimer = Math.max(0, n.litTimer - dt);
      }

      const distXZ = Math.hypot(playerX - n.x, playerZ - n.z);
      const distY = Math.abs(playerY + 1.1 - n.y);

      // Awaken when pilgrim touches/glides near OR chimes Spirit Pulse [F]
      if (n.litTimer <= 0.1 && distXZ <= triggerRadius && (pulseActive || distY <= 4.5)) {
        n.litTimer = 14.0;
        awakenedCount++;
        lastPos.set(n.x, n.y + bob, n.z);
        if (distXZ <= 6.2) {
          upliftTriggered = true;
        }
      }

      const litFrac = Math.min(1, n.litTimer / 3.0);
      n.coreMat.emissiveIntensity = (0.58 + litFrac * 1.45 + Math.sin(elapsed * 3.0 + n.phase) * 0.12) * brightnessScale;
      const haloScale = 0.72 + litFrac * 0.95 + Math.sin(elapsed * 2.2 + n.phase) * 0.08;
      n.haloMesh.scale.setScalar(haloScale);
      n.haloMesh.rotation.z = elapsed * (0.6 + litFrac * 1.8);
      n.haloMat.opacity = (0.14 + litFrac * 0.62) * brightnessScale;
    }

    return { awakenedCount, upliftTriggered, lastPos };
  }

  return {
    group,
    nodes,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
