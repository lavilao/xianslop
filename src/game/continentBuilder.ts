import * as THREE from 'three';
import { createWildlifeAgents, stepWildlifeAgents, type WildlifeAgent } from './continentEcology';
import { OrganicMeshBuilder } from './organicGeo';
import { ANCIENT_CLUES, CONTINENTAL_ROUTES, EXPLORATION_SITES, groundHeightAt, pathCenterXAtZ } from './worldData';
import { buildChineseRoofGeo, buildGnarledTreeGeos, buildTraditionalHouseGroup } from './xianxiaModels';

export interface ContinentSharedMaterials {
  stoneMat: THREE.Material;
  darkStoneMat: THREE.Material;
  marbleMat: THREE.Material;
  bronzeMat: THREE.Material;
  jadeMat: THREE.Material;
  woodMat: THREE.Material;
  crimsonLacquerMat: THREE.Material;
  goldGlowMat: THREE.Material;
  warmPaperMat: THREE.Material;
  lanternGlowMat: THREE.Material;
  organicVertexMat: THREE.Material;
  boxGeo: THREE.BufferGeometry;
  cylGeo: THREE.BufferGeometry;
  octGeo: THREE.BufferGeometry;
}

export interface OuterContinentSystem {
  group: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    brightnessScale: number,
    pulseWaveTimer: number,
    playerX: number,
    playerZ: number,
    playerDashing: boolean
  ) => void;
  dispose: () => void;
}

/**
 * Sculpted Mythic Spirit Deer (Jiuse Lu · 九色灵鹿):
 * Anatomical arched torso, slender articulated legs with dark jade hooves,
 * graceful S-curved neck, sculpted muzzle & alert ears, flowing spirit tail,
 * and multi-tine branching luminous jade antlers.
 */
function buildSpiritDeerRig(
  disposables: { dispose: () => void }[]
): { root: THREE.Group; head: THREE.Group; legs: THREE.Group[]; tail: THREE.Mesh } {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.04,
    envMapIntensity: 0.24,
  });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: 0x8effea,
    emissive: 0x2ec4a3,
    emissiveIntensity: 0.65,
    roughness: 0.28,
    metalness: 0.15,
  });

  // Sculpted anatomical torso with cream back, soft dappled flanks & jade dorsal stripe
  const tb = new OrganicMeshBuilder();
  tb.addTube(
    [
      new THREE.Vector3(0, 1.18, -0.78), // haunch
      new THREE.Vector3(0, 1.24, -0.35), // croup
      new THREE.Vector3(0, 1.17, 0.08), // slim waist
      new THREE.Vector3(0, 1.26, 0.56), // broad chest
      new THREE.Vector3(0, 1.32, 0.76), // shoulder base
    ],
    (t) => (t < 0.25 ? 0.34 : t < 0.58 ? 0.3 + Math.sin(t * Math.PI) * 0.05 : 0.36 - (t - 0.58) * 0.24),
    (t, _a, out) => out.setHex(0xf3ece0).lerp(new THREE.Color(0xcde6df), Math.pow(Math.abs(t - 0.45), 1.4) * 0.65),
    10
  );
  // Subtle rounded ribcage swell & rump musculature
  tb.addSculptedBoulder(new THREE.Vector3(0, 1.18, -0.58), 0.36, 0.34, 0.38, 0.06, 0xd8d1c2, 0xf7f1e6, 2, 1.3);
  tb.addSculptedBoulder(new THREE.Vector3(0, 1.21, 0.44), 0.35, 0.36, 0.42, 0.05, 0xdde5de, 0xf7f1e6, 2, 2.7);
  const torsoGeo = tb.build();

  // Articulated tapered slender legs with dark jade hooves
  const legBuilder = new OrganicMeshBuilder();
  legBuilder.addTube(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.44, -0.05),
      new THREE.Vector3(0, -0.88, 0.02),
      new THREE.Vector3(0, -1.04, 0.05),
    ],
    (t) => (t < 0.15 ? 0.12 : t < 0.85 ? 0.075 - t * 0.02 : 0.068),
    (t, _a, out) => (t > 0.86 ? out.setHex(0x28423b) : out.setHex(0xe8e0d0).lerp(new THREE.Color(0xbad4cc), t * 0.5)),
    7
  );
  const legGeo = legBuilder.build();

  // Graceful S-curved neck + sculpted wedge skull + alert ears
  const hb = new OrganicMeshBuilder();
  hb.addTube(
    [
      new THREE.Vector3(0, 0.0, 0.0),
      new THREE.Vector3(0, 0.32, 0.18),
      new THREE.Vector3(0, 0.64, 0.24),
      new THREE.Vector3(0, 0.78, 0.28),
    ],
    (t) => 0.19 - t * 0.065,
    (t, _a, out) => out.setHex(0xe6dfd0).lerp(new THREE.Color(0xfbf5ea), t),
    8
  );
  // Sculpted deer head tapering to dark nose muzzle
  hb.addTube(
    [
      new THREE.Vector3(0, 0.78, 0.18),
      new THREE.Vector3(0, 0.8, 0.4),
      new THREE.Vector3(0, 0.73, 0.62),
      new THREE.Vector3(0, 0.7, 0.74),
    ],
    (t) => 0.165 * (1 - t * 0.62),
    (t, _a, out) => (t > 0.82 ? out.setHex(0x24282b) : out.setHex(0xf3ece0)),
    8
  );
  // Alert cupped ears
  for (const sx of [-1, 1]) {
    hb.addCurvedRibOrBlade(
      [
        new THREE.Vector3(sx * 0.12, 0.86, 0.22),
        new THREE.Vector3(sx * 0.24, 1.0, 0.15),
        new THREE.Vector3(sx * 0.31, 1.1, 0.1),
      ],
      (t) => 0.065 * Math.sin(Math.min(1, t) * Math.PI * 0.88 + 0.1),
      () => 0.018,
      new THREE.Vector3(0, 0, 1),
      (t, out) => out.setHex(0xe8dfd0).lerp(new THREE.Color(0x95c9bd), t)
    );
  }
  const headGeo = hb.build();

  // Multi-tine branching glowing jade antlers
  const ab = new OrganicMeshBuilder();
  for (const sx of [-1, 1]) {
    // Sweeping main beam
    ab.addTube(
      [
        new THREE.Vector3(sx * 0.08, 0.89, 0.24),
        new THREE.Vector3(sx * 0.24, 1.14, 0.16),
        new THREE.Vector3(sx * 0.42, 1.38, 0.04),
        new THREE.Vector3(sx * 0.52, 1.62, -0.02),
      ],
      (t) => 0.046 * (1 - t * 0.65),
      (t, _a, out) => out.setHex(0x3ecfb2).lerp(new THREE.Color(0xb8fff0), t),
      6
    );
    // Forward brow tine
    ab.addTube(
      [
        new THREE.Vector3(sx * 0.2, 1.08, 0.19),
        new THREE.Vector3(sx * 0.26, 1.24, 0.36),
        new THREE.Vector3(sx * 0.24, 1.36, 0.44),
      ],
      (t) => 0.028 * (1 - t * 0.6),
      (_t, _a, out) => out.setHex(0x88ffea),
      5
    );
    // Upper crown fork tine
    ab.addTube(
      [
        new THREE.Vector3(sx * 0.38, 1.34, 0.07),
        new THREE.Vector3(sx * 0.3, 1.54, 0.22),
      ],
      (t) => 0.026 * (1 - t * 0.65),
      (_t, _a, out) => out.setHex(0xb8fff0),
      5
    );
    // Rear crown tine
    ab.addTube(
      [
        new THREE.Vector3(sx * 0.44, 1.44, 0.02),
        new THREE.Vector3(sx * 0.62, 1.58, -0.14),
      ],
      (t) => 0.025 * (1 - t * 0.65),
      (_t, _a, out) => out.setHex(0x88ffea),
      5
    );
  }
  const antlerGeo = ab.build();

  // Flowing pale-jade spirit tail tuft
  const tailGeo = new THREE.ConeGeometry(0.11, 0.42, 7);
  tailGeo.rotateX(-Math.PI * 0.68);
  disposables.push(bodyMat, antlerMat, torsoGeo, legGeo, headGeo, antlerGeo, tailGeo);

  const torso = new THREE.Mesh(torsoGeo, bodyMat);
  torso.castShadow = true;
  root.add(torso);

  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [
    [-0.2, 0.5],
    [0.2, 0.5],
    [-0.2, -0.56],
    [0.2, -0.56],
  ]) {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 1.04, lz);
    const legMesh = new THREE.Mesh(legGeo, bodyMat);
    legMesh.castShadow = true;
    legPivot.add(legMesh);
    root.add(legPivot);
    legs.push(legPivot);
  }

  const head = new THREE.Group();
  head.position.set(0, 1.24, 0.6);
  head.add(new THREE.Mesh(headGeo, bodyMat));
  head.add(new THREE.Mesh(antlerGeo, antlerMat));
  // Subtle dark obsidian eyes
  const eyeGeo = new THREE.SphereGeometry(0.032, 6, 5);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x162221 });
  disposables.push(eyeGeo, eyeMat);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(sx * 0.12, 0.82, 0.41);
    head.add(eye);
  }
  root.add(head);

  const tail = new THREE.Mesh(tailGeo, bodyMat);
  tail.position.set(0, 1.12, -0.92);
  root.add(tail);

  return { root, head, legs, tail };
}

/**
 * Sculpted Mythic Celestial Fox (Huli · 玉狐):
 * Sleek arched body, slender crimson-socked legs, cream chest ruff, wedge skull with
 * tall cupped ears, and a graceful fan of 3 undulating plumed spirit tails tipped in vermilion-gold.
 */
function buildCelestialFoxRig(
  disposables: { dispose: () => void }[]
): { root: THREE.Group; tailGroup: THREE.Group; head: THREE.Group; legs: THREE.Group[] } {
  const root = new THREE.Group();

  const foxMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.2,
  });

  // Arched sleek body with fluffy chest ruff
  const bb = new OrganicMeshBuilder();
  bb.addTube(
    [
      new THREE.Vector3(0, 0.46, -0.48),
      new THREE.Vector3(0, 0.5, -0.15),
      new THREE.Vector3(0, 0.48, 0.18),
      new THREE.Vector3(0, 0.55, 0.42),
    ],
    (t) => (t < 0.25 ? 0.18 : t < 0.7 ? 0.2 + Math.sin(t * Math.PI) * 0.03 : 0.22),
    (t, _a, out) => out.setHex(0xf9f1e6).lerp(new THREE.Color(0xebd4c0), (1 - t) * 0.35),
    9
  );
  // Fluffy white-cream chest ruff
  bb.addSculptedBoulder(new THREE.Vector3(0, 0.5, 0.4), 0.23, 0.22, 0.22, 0.1, 0xfff6eb, 0xf2e3d0, 2, 4.1);
  const bodyGeo = bb.build();

  // Slender tapered legs fading to vermilion-ink stockings
  const lb = new OrganicMeshBuilder();
  lb.addTube(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.24, -0.03),
      new THREE.Vector3(0, -0.44, 0.02),
    ],
    (t) => 0.068 * (1 - t * 0.32),
    (t, _a, out) => out.setHex(0xf8efe3).lerp(new THREE.Color(0xb83c2c), Math.pow(t, 1.3)),
    6
  );
  const legGeo = lb.build();

  // Sculpted fox skull with slender snout, dark nose & tall cupped crimson-tipped ears
  const hb = new OrganicMeshBuilder();
  hb.addTube(
    [
      new THREE.Vector3(0, 0.04, -0.08),
      new THREE.Vector3(0, 0.06, 0.14),
      new THREE.Vector3(0, 0.01, 0.36),
      new THREE.Vector3(0, -0.01, 0.48),
    ],
    (t) => (t < 0.4 ? 0.175 : 0.175 * (1 - (t - 0.3) * 1.15)),
    (t, _a, out) => (t > 0.85 ? out.setHex(0x221d1e) : out.setHex(0xfff6eb).lerp(new THREE.Color(0xe6c0a4), t * 0.35)),
    8
  );
  for (const sx of [-1, 1]) {
    hb.addCurvedRibOrBlade(
      [
        new THREE.Vector3(sx * 0.1, 0.12, 0.02),
        new THREE.Vector3(sx * 0.17, 0.3, -0.02),
        new THREE.Vector3(sx * 0.19, 0.43, -0.04),
      ],
      (t) => 0.075 * Math.sin(Math.min(1, t) * Math.PI * 0.85 + 0.12),
      () => 0.02,
      new THREE.Vector3(0, 0, 1),
      (t, out) => out.setHex(0xf8efe3).lerp(new THREE.Color(0xc43c2c), Math.pow(t, 1.2))
    );
  }
  const headGeo = hb.build();

  // Three undulating plumed spirit tails fanning gracefully like a mythic Huli
  const tailBuilder = new OrganicMeshBuilder();
  const tailAngles = [-0.52, 0, 0.52];
  for (let i = 0; i < tailAngles.length; i++) {
    const yaw = tailAngles[i];
    const spread = Math.sin(yaw);
    const len = i === 1 ? 1.18 : 0.98;
    const hLift = i === 1 ? 0.56 : 0.42;
    tailBuilder.addTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(spread * 0.28, hLift * 0.52, -len * 0.38),
        new THREE.Vector3(spread * 0.55, hLift, -len * 0.72),
        new THREE.Vector3(spread * 0.42, hLift * 1.18, -len),
      ],
      (t) => (0.08 + Math.sin(Math.pow(t, 0.85) * Math.PI) * 0.14) * (1 - t * 0.35),
      (t, _a, out) =>
        t < 0.55
          ? out.setHex(0xfff6eb)
          : out.setHex(0xfff6eb).lerp(new THREE.Color(i === 1 ? 0xd8462c : 0xe37c34), (t - 0.55) / 0.45),
      8
    );
  }
  const tailGeo = tailBuilder.build();
  disposables.push(foxMat, bodyGeo, legGeo, headGeo, tailGeo);

  const body = new THREE.Mesh(bodyGeo, foxMat);
  body.castShadow = true;
  root.add(body);

  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [
    [-0.14, 0.3],
    [0.14, 0.3],
    [-0.14, -0.34],
    [0.14, -0.34],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 0.44, lz);
    pivot.add(new THREE.Mesh(legGeo, foxMat));
    root.add(pivot);
    legs.push(pivot);
  }

  const head = new THREE.Group();
  head.position.set(0, 0.62, 0.44);
  head.add(new THREE.Mesh(headGeo, foxMat));
  root.add(head);

  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.5, -0.45);
  tailGroup.add(new THREE.Mesh(tailGeo, foxMat));
  root.add(tailGroup);

  return { root, tailGroup, head, legs };
}

/**
 * Builds a traditional Chinese stone palace lantern (shidenglong) with glowing warm paper core.
 */
function buildStoneLantern(
  stoneMat: THREE.Material,
  glowMat: THREE.Material,
  boxGeo: THREE.BufferGeometry,
  cylGeo: THREE.BufferGeometry,
  octGeo: THREE.BufferGeometry
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(cylGeo, stoneMat);
  base.scale.set(0.95, 0.28, 0.95);
  base.position.y = 0.14;
  g.add(base);

  const post = new THREE.Mesh(cylGeo, stoneMat);
  post.scale.set(0.32, 1.35, 0.32);
  post.position.y = 0.9;
  g.add(post);

  const firebox = new THREE.Mesh(boxGeo, glowMat);
  firebox.scale.set(0.46, 0.52, 0.46);
  firebox.position.y = 1.75;
  g.add(firebox);

  const roof = new THREE.Mesh(cylGeo, stoneMat);
  roof.scale.set(1.15, 0.26, 1.15);
  roof.position.y = 2.1;
  g.add(roof);

  const bud = new THREE.Mesh(octGeo, stoneMat);
  bud.scale.set(0.22, 0.28, 0.22);
  bud.position.y = 2.34;
  g.add(bud);
  return g;
}

/**
 * Builds a sculpted three-legged bronze ritual Ding cauldron tripod.
 */
function buildBronzeDing(
  bronzeMat: THREE.Material,
  glowMat: THREE.Material | null,
  cylGeo: THREE.BufferGeometry,
  octGeo: THREE.BufferGeometry,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(cylGeo, bronzeMat);
    leg.scale.set(0.18, 0.95, 0.18);
    leg.position.set(Math.cos(ang) * 0.48, 0.42, Math.sin(ang) * 0.48);
    leg.rotation.set(Math.sin(ang) * 0.12, 0, -Math.cos(ang) * 0.12);
    g.add(leg);
  }
  const bowl = new THREE.Mesh(cylGeo, bronzeMat);
  bowl.scale.set(1.38, 0.72, 1.38);
  bowl.position.y = 1.02;
  g.add(bowl);

  const rim = new THREE.Mesh(cylGeo, bronzeMat);
  rim.scale.set(1.56, 0.14, 1.56);
  rim.position.y = 1.4;
  g.add(rim);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(cylGeo, bronzeMat);
    ear.scale.set(0.14, 0.48, 0.24);
    ear.position.set(sx * 0.72, 1.62, 0);
    g.add(ear);
  }
  if (glowMat) {
    const flame = new THREE.Mesh(octGeo, glowMat);
    flame.scale.set(0.42, 0.72, 0.42);
    flame.position.y = 1.72;
    g.add(flame);
  }
  return g;
}

/**
 * Full Non-Linear Continent Builder (Upgraded Sculptural Detail):
 * 1. Six outer-continent provinces deeply grounded on plateau skirts with authentic Xianxia architecture
 * 2. Enterable vaulted subterranean Jiuhuan Chao (九环朝) Sanctuary with carved arch ribs, inlaid floor medallion, ornate Orrery & ritual braziers
 * 3. Autonomous sculpted Spirit Deer (Jiuse Lu) & multi-tailed Celestial Foxes (Huli)
 * 4. Pulse-reactive Jiuhuan Chao nine-ring clue steles for the 5 outer-continent clues
 */
export function buildOuterContinent(mats: ContinentSharedMaterials): OuterContinentSystem {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const clueMats: Array<{ mat: THREE.MeshStandardMaterial; x: number; z: number }> = [];
  const orreryRings: THREE.Mesh[] = [];
  const lanternFloats: THREE.Object3D[] = [];
  const floatingShards: THREE.Object3D[] = [];
  let vaultLightRef: THREE.PointLight | null = null;

  const siteById = new Map(EXPLORATION_SITES.map((s) => [s.id, s]));

  // Shared curved roof geos & painterly gnarled pine geos
  const villageRoofGeo = buildChineseRoofGeo(4.1, 3.3, 2.1, 0.26, 0x263140, 0x4f647a, 0xc7954a);
  const slateRoofGeo = buildChineseRoofGeo(4.0, 3.4, 2.2, 0.24, 0x1c212b, 0x3b4454, 0xa89b82);
  const jadeRoofGeo = buildChineseRoofGeo(4.1, 3.5, 2.3, 0.3, 0x1a4f43, 0x42b093, 0xe8c068);
  const pineGeos = buildGnarledTreeGeos(0x1f4e3c, 0x5ca17b, 53);
  const cliffPineGeos = buildGnarledTreeGeos(0x1b473a, 0x73bf96, 89);
  disposables.push(
    villageRoofGeo,
    slateRoofGeo,
    jadeRoofGeo,
    pineGeos.trunkGeo,
    pineGeos.canopyGeo,
    cliffPineGeos.trunkGeo,
    cliffPineGeos.canopyGeo
  );

  // Subtle connecting stone trail pavers along non-linear outer loops
  const stoneTrailMat = new THREE.MeshStandardMaterial({
    color: 0x8b8473,
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.14,
  });
  disposables.push(stoneTrailMat);
  for (const route of CONTINENTAL_ROUTES) {
    if (route.kind !== 'outer_loop') continue;
    const a = siteById.get(route.from);
    const b = siteById.get(route.to);
    if (!a || !b) continue;
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(4, Math.min(18, Math.floor(dist / 12)));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const tx = a.x + (b.x - a.x) * t;
      const tz = a.z + (b.z - a.z) * t;
      if (tz < -286 && tz > -556 && Math.abs(tx - pathCenterXAtZ(tz)) > 20 && Math.abs(tx - pathCenterXAtZ(tz)) < 72) {
        continue;
      }
      const ty = groundHeightAt(tx, tz);
      const stepStone = new THREE.Mesh(mats.cylGeo, stoneTrailMat);
      stepStone.scale.set(1.5, 0.45, 1.3);
      stepStone.position.set(tx, ty - 0.08, tz);
      group.add(stepStone);
    }
  }

  // 1. CLOUD-STEP RICE HAMLETS (mortal-east-terraces, z=406, x=cx+96)
  const terracesSite = siteById.get('mortal-east-terraces')!;
  {
    const tx = terracesSite.x;
    const tz = terracesSite.z;
    const ty = groundHeightAt(tx, tz);
    const hamlet = new THREE.Group();
    hamlet.position.set(tx, ty, tz);

    // Deeply grounded retaining terrace drum (10m deep skirt so it never floats on slopes)
    const terrace = new THREE.Mesh(mats.cylGeo, mats.stoneMat);
    terrace.scale.set(24, 10.0, 22);
    terrace.position.y = -4.92;
    terrace.receiveShadow = true;
    hamlet.add(terrace);

    const terraceRim = new THREE.Mesh(mats.cylGeo, mats.darkStoneMat);
    terraceRim.scale.set(24.6, 0.35, 22.6);
    terraceRim.position.y = 0.05;
    hamlet.add(terraceRim);

    for (let i = 0; i < 2; i++) {
      const house = buildTraditionalHouseGroup(
        {
          stoneMat: mats.stoneMat,
          woodMat: mats.woodMat,
          crimsonMat: mats.crimsonLacquerMat,
          warmPaperMat: mats.warmPaperMat,
          roofMat: mats.organicVertexMat,
          lanternMat: mats.lanternGlowMat,
        },
        { boxGeo: mats.boxGeo, cylGeo: mats.cylGeo, roofGeo: villageRoofGeo, octGeo: mats.octGeo },
        0.92 - i * 0.08
      );
      house.position.set(i === 0 ? -7.2 : 6.8, 0.16, i === 0 ? -4.4 : 0.8);
      house.rotation.y = i === 0 ? 0.38 : -0.58;
      hamlet.add(house);
    }

    // Stepped rice paddies with deep stone retaining walls + glossy flooded water surface
    const paddyWaterMat = new THREE.MeshStandardMaterial({
      color: 0x3b6e66,
      roughness: 0.16,
      metalness: 0.28,
      envMapIntensity: 0.65,
    });
    const paddyWallMat = new THREE.MeshStandardMaterial({ color: 0x5c6654, roughness: 0.94 });
    disposables.push(paddyWaterMat, paddyWallMat);
    for (let p = 0; p < 3; p++) {
      const py = 0.15 + p * 0.24;
      const wall = new THREE.Mesh(mats.boxGeo, paddyWallMat);
      wall.scale.set(10.0, 6.0, 3.2);
      wall.position.set(-2.6 + p * 1.4, py - 2.95, 5.2 + p * 2.6);
      hamlet.add(wall);

      const water = new THREE.Mesh(mats.boxGeo, paddyWaterMat);
      water.scale.set(9.1, 0.14, 2.45);
      water.position.set(-2.6 + p * 1.4, py + 0.05, 5.2 + p * 2.6);
      hamlet.add(water);
    }

    // Carved stone palace lanterns framing the hamlet plaza
    for (const [lx, lz] of [
      [-1.8, -6.2],
      [2.6, 3.6],
    ]) {
      const lantern = buildStoneLantern(mats.stoneMat, mats.lanternGlowMat, mats.boxGeo, mats.cylGeo, mats.octGeo);
      lantern.position.set(lx, 0.16, lz);
      hamlet.add(lantern);
    }

    // One leaning plum-blossom / pine framing the rear edge
    const tree = new THREE.Group();
    tree.position.set(1.2, -0.1, -8.8);
    tree.scale.setScalar(1.08);
    tree.add(new THREE.Mesh(cliffPineGeos.trunkGeo, mats.organicVertexMat));
    tree.add(new THREE.Mesh(cliffPineGeos.canopyGeo, mats.organicVertexMat));
    hamlet.add(tree);

    group.add(hamlet);
  }

  // 2. MONUMENTAL JIUHUAN CHAO (九环朝) OUTER WATCHTOWER (mortal-west-pass, z=362, x=cx-96)
  const watchSite = siteById.get('mortal-west-pass')!;
  {
    const wx = watchSite.x;
    const wz = watchSite.z;
    const wy = groundHeightAt(wx, wz);
    const tower = new THREE.Group();
    tower.position.set(wx, wy, wz);

    // Deeply anchored battered stone bastion descending 8.5m into the hillside
    const bastionBase = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    bastionBase.scale.set(16.8, 8.6, 16.8);
    bastionBase.position.y = -4.1;
    tower.add(bastionBase);

    const bastionStep = new THREE.Mesh(mats.boxGeo, mats.stoneMat);
    bastionStep.scale.set(11.8, 1.35, 11.8);
    bastionStep.position.y = 0.65;
    tower.add(bastionStep);

    // Approach stone staircase rising up the east face
    for (let s = 0; s < 5; s++) {
      const stair = new THREE.Mesh(mats.boxGeo, mats.stoneMat);
      stair.scale.set(1.4, 0.35 + s * 0.18, 4.4);
      stair.position.set(9.2 - s * 0.9, 0.1 + s * 0.14, 0);
      tower.add(stair);
    }

    // Tapered octagonal basalt tower core
    const shaftGeo = new THREE.CylinderGeometry(2.35, 3.25, 10.6, 8);
    disposables.push(shaftGeo);
    const shaft = new THREE.Mesh(shaftGeo, mats.darkStoneMat);
    shaft.position.y = 6.2;
    shaft.castShadow = true;
    tower.add(shaft);

    // 8 carved vertical bronze-capped corner pilasters / buttresses
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const pilaster = new THREE.Mesh(mats.boxGeo, mats.stoneMat);
      pilaster.scale.set(0.46, 10.4, 0.56);
      pilaster.position.set(Math.cos(ang) * 2.75, 6.0, Math.sin(ang) * 2.75);
      pilaster.rotation.y = -ang;
      tower.add(pilaster);
    }

    // 4 recessed bronze-framed observation windows with warm glowing slits
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const winFrame = new THREE.Mesh(mats.boxGeo, mats.bronzeMat);
      winFrame.scale.set(0.32, 2.2, 0.96);
      winFrame.position.set(Math.cos(ang) * 2.68, 7.6, Math.sin(ang) * 2.68);
      winFrame.rotation.y = -ang;
      tower.add(winFrame);

      const slit = new THREE.Mesh(mats.boxGeo, mats.lanternGlowMat);
      slit.scale.set(0.38, 1.65, 0.5);
      slit.position.set(Math.cos(ang) * 2.7, 7.6, Math.sin(ang) * 2.7);
      slit.rotation.y = -ang;
      tower.add(slit);
    }

    // 3 horizontal carved bronze Nine-Ring collar bands
    for (const [bandY, bandR] of [
      [2.8, 3.22],
      [6.1, 2.86],
      [9.4, 2.54],
    ]) {
      const collarGeo = new THREE.TorusGeometry(bandR, 0.16, 8, 28);
      collarGeo.rotateX(Math.PI * 0.5);
      const collar = new THREE.Mesh(collarGeo, mats.bronzeMat);
      collar.position.y = bandY;
      tower.add(collar);
      disposables.push(collarGeo);
    }

    // Cantilevered upper gallery cornice balcony with bronze balustrade
    const balcony = new THREE.Mesh(mats.cylGeo, mats.darkStoneMat);
    balcony.scale.set(7.4, 0.72, 7.4);
    balcony.position.y = 11.4;
    tower.add(balcony);

    const railGeo = new THREE.TorusGeometry(3.45, 0.11, 8, 28);
    railGeo.rotateX(Math.PI * 0.5);
    const rail = new THREE.Mesh(railGeo, mats.bronzeMat);
    rail.position.y = 12.2;
    tower.add(rail);
    disposables.push(railGeo);

    // Interlocking 3-ring rotating bronze & jade Nine-Ring Meridian Armillary Crown
    const crownSpecs: Array<[number, THREE.Material, number]> = [
      [2.75, mats.bronzeMat, 0.19],
      [2.1, mats.jadeMat, 0.14],
      [1.45, mats.goldGlowMat, 0.11],
    ];
    crownSpecs.forEach(([r, mat, tube], idx) => {
      const rg = new THREE.TorusGeometry(r, tube, 10, 36);
      const ring = new THREE.Mesh(rg, mat);
      ring.position.set(0, 14.3, 0);
      ring.rotation.set(idx * 0.65, idx * 0.9, 0);
      ring.userData.noCollide = true;
      tower.add(ring);
      orreryRings.push(ring);
      disposables.push(rg);
    });

    const beaconOrb = new THREE.Mesh(mats.octGeo, mats.jadeMat);
    beaconOrb.scale.setScalar(0.92);
    beaconOrb.position.set(0, 14.3, 0);
    tower.add(beaconOrb);

    // Corner bronze braziers on the bastion plaza
    for (const [bx, bz] of [
      [5.4, 5.4],
      [5.4, -5.4],
    ]) {
      const ding = buildBronzeDing(mats.bronzeMat, mats.lanternGlowMat, mats.cylGeo, mats.octGeo, 0.85);
      ding.position.set(bx, 0.25, bz);
      tower.add(ding);
    }

    group.add(tower);
  }

  // 3. SPIRIT-MIST BEASTWOOD SANCTUARY (spiritual-east-beastwood, z=162, x=cx+94)
  const beastwoodSite = siteById.get('spiritual-east-beastwood')!;
  {
    const bx = beastwoodSite.x;
    const bz = beastwoodSite.z;
    const by = groundHeightAt(bx, bz);
    const grove = new THREE.Group();
    grove.position.set(bx, by, bz);

    // Ring of painterly gnarled old-growth pines framing a clear sunlit deer meadow
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const dist = 14.6 + (i % 2) * 3.6;
      const tGroup = new THREE.Group();
      tGroup.position.set(Math.cos(ang) * dist, -0.35, Math.sin(ang) * dist);
      tGroup.rotation.y = ang * 1.7;
      tGroup.scale.setScalar(0.96 + (i % 3) * 0.14);
      tGroup.add(new THREE.Mesh(pineGeos.trunkGeo, mats.organicVertexMat));
      tGroup.add(new THREE.Mesh(pineGeos.canopyGeo, mats.organicVertexMat));
      grove.add(tGroup);
    }

    // Tiered carved jade-and-stone boundary shrine altar
    const altarBase = new THREE.Mesh(mats.cylGeo, mats.stoneMat);
    altarBase.scale.set(4.8, 1.2, 4.8);
    altarBase.position.y = -0.2;
    grove.add(altarBase);

    const altarMid = new THREE.Mesh(mats.cylGeo, mats.marbleMat);
    altarMid.scale.set(3.0, 0.65, 3.0);
    altarMid.position.y = 0.68;
    grove.add(altarMid);

    const chimeRingGeo = new THREE.TorusGeometry(1.15, 0.1, 8, 28);
    const chimeRing = new THREE.Mesh(chimeRingGeo, mats.jadeMat);
    chimeRing.position.set(0, 2.55, 0);
    chimeRing.userData.noCollide = true;
    grove.add(chimeRing);
    orreryRings.push(chimeRing);
    disposables.push(chimeRingGeo);

    // Soft glowing meadow spirit-lotus tufts
    const lotusMat = new THREE.MeshBasicMaterial({ color: 0x9efbe6, transparent: true, opacity: 0.72 });
    disposables.push(lotusMat);
    for (let f = 0; f < 10; f++) {
      const ang = (f / 10) * Math.PI * 2 + 0.3;
      const dist = 5.5 + (f % 3) * 2.8;
      const bud = new THREE.Mesh(mats.octGeo, lotusMat);
      bud.scale.set(0.18, 0.28, 0.18);
      bud.position.set(Math.cos(ang) * dist, 0.28, Math.sin(ang) * dist);
      bud.userData.noCollide = true;
      grove.add(bud);
      lanternFloats.push(bud);
    }

    group.add(grove);
  }

  // 4. CLIFFSIDE CAVE OF ENLIGHTENMENT (spiritual-west-cave, z=92, x=cx-92)
  const caveSite = siteById.get('spiritual-west-cave')!;
  {
    const cx = caveSite.x;
    const cz = caveSite.z;
    const cy = groundHeightAt(cx, cz);
    const cave = new THREE.Group();
    cave.position.set(cx, cy, cz);

    const archBuilder = new OrganicMeshBuilder();
    archBuilder.addSculptedBoulder(new THREE.Vector3(-4.8, 3.6, -2.2), 3.8, 5.8, 4.4, 0.25, 0x202e34, 0x4e6860, 2, 92.1, true);
    archBuilder.addSculptedBoulder(new THREE.Vector3(-4.8, 3.4, 2.6), 3.6, 5.4, 4.2, 0.25, 0x223036, 0x526b62, 2, 93.4, true);
    archBuilder.addSculptedBoulder(new THREE.Vector3(-2.4, 7.6, 0.2), 4.6, 2.8, 7.2, 0.24, 0x26353a, 0x5e786e, 2, 94.7, true);
    const archGeo = archBuilder.build();
    disposables.push(archGeo);
    cave.add(new THREE.Mesh(archGeo, mats.organicVertexMat));

    // Elevated circular marble meditation dais + golden lotus cushion
    const dais = new THREE.Mesh(mats.cylGeo, mats.marbleMat);
    dais.scale.set(4.6, 1.2, 4.6);
    dais.position.set(1.2, -0.25, 0);
    cave.add(dais);

    const cushionGeo = new THREE.CylinderGeometry(1.1, 1.25, 0.34, 16);
    disposables.push(cushionGeo);
    const cushion = new THREE.Mesh(cushionGeo, mats.goldGlowMat);
    cushion.position.set(1.2, 0.45, 0);
    cave.add(cushion);

    // Sculpted bronze ritual Ding incense tripod
    const ding = buildBronzeDing(mats.bronzeMat, mats.lanternGlowMat, mats.cylGeo, mats.octGeo, 0.92);
    ding.position.set(4.0, 0.0, 0);
    cave.add(ding);

    // Iconic leaning cliffside jade pine above the cave mouth
    const cliffTree = new THREE.Group();
    cliffTree.position.set(-1.6, 8.8, -1.8);
    cliffTree.rotation.z = -0.35;
    cliffTree.scale.setScalar(0.9);
    cliffTree.add(new THREE.Mesh(cliffPineGeos.trunkGeo, mats.organicVertexMat));
    cliffTree.add(new THREE.Mesh(cliffPineGeos.canopyGeo, mats.organicVertexMat));
    cave.add(cliffTree);

    group.add(cave);
  }

  // 5. LANTERN MARSH & FERRYMAN HAMLET (xuan-east-lantern-field, z=-148, x=cx+92)
  const marshSite = siteById.get('xuan-east-lantern-field')!;
  {
    const mx = marshSite.x;
    const mz = marshSite.z;
    const my = groundHeightAt(mx, mz);
    const marsh = new THREE.Group();
    marsh.position.set(mx, my, mz);

    // Dark mirror-like underworld reflection pool
    const poolMat = new THREE.MeshStandardMaterial({
      color: 0x101c24,
      roughness: 0.09,
      metalness: 0.48,
      envMapIntensity: 0.85,
    });
    disposables.push(poolMat);
    const pool = new THREE.Mesh(mats.cylGeo, poolMat);
    pool.scale.set(22, 0.6, 20);
    pool.position.y = -0.18;
    marsh.add(pool);

    // Deep timber-and-stone dock anchored firmly through the pool
    const dock = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    dock.scale.set(16.0, 4.6, 13.5);
    dock.position.set(2.5, -2.0, -1.5);
    marsh.add(dock);

    const hut = buildTraditionalHouseGroup(
      {
        stoneMat: mats.darkStoneMat,
        woodMat: mats.woodMat,
        crimsonMat: mats.crimsonLacquerMat,
        warmPaperMat: mats.warmPaperMat,
        roofMat: mats.organicVertexMat,
        lanternMat: mats.jadeMat,
      },
      { boxGeo: mats.boxGeo, cylGeo: mats.cylGeo, roofGeo: slateRoofGeo, octGeo: mats.octGeo },
      0.9
    );
    hut.position.set(4.5, 0.35, -3.0);
    hut.rotation.y = -0.82;
    marsh.add(hut);

    const ghostLampMat = new THREE.MeshBasicMaterial({
      color: 0x7ef9e0,
      transparent: true,
      opacity: 0.84,
    });
    disposables.push(ghostLampMat);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const dist = 8.4 + (i % 2) * 1.9;
      const lotusGroup = new THREE.Group();
      lotusGroup.position.set(Math.cos(ang) * dist - 1.5, 0.25 + (i % 3) * 0.45, Math.sin(ang) * dist + 1.0);
      const petal = new THREE.Mesh(mats.cylGeo, mats.darkStoneMat);
      petal.scale.set(0.65, 0.1, 0.65);
      lotusGroup.add(petal);
      const lamp = new THREE.Mesh(mats.octGeo, ghostLampMat);
      lamp.scale.set(0.28, 0.42, 0.28);
      lamp.position.y = 0.28;
      lamp.userData.noCollide = true;
      lotusGroup.add(lamp);
      marsh.add(lotusGroup);
      lanternFloats.push(lotusGroup);
    }
    group.add(marsh);
  }

  // 6. BROKEN SOVEREIGN OBSERVATORY ISLE (immortal-west-archipelago, z=-392, x=cx-90)
  const westIsleSite = siteById.get('immortal-west-archipelago')!;
  {
    const ix = westIsleSite.x;
    const iz = westIsleSite.z;
    const iy = groundHeightAt(ix, iz);
    const isle = new THREE.Group();
    isle.position.set(ix, iy, iz);

    const rootBuilder = new OrganicMeshBuilder();
    rootBuilder.addSculptedBoulder(new THREE.Vector3(0, -6.2, 0), 17.8, 5.8, 14.8, 0.26, 0x1b2038, 0x3b4469, 2, 77.2, false);
    const rootGeo = rootBuilder.build();
    disposables.push(rootGeo);
    isle.add(new THREE.Mesh(rootGeo, mats.organicVertexMat));

    // Tiered white-jade circular terrace deck
    const deck = new THREE.Mesh(mats.cylGeo, mats.marbleMat);
    deck.scale.set(22, 1.4, 20);
    deck.position.y = -0.45;
    isle.add(deck);

    const sanctPav = buildTraditionalHouseGroup(
      {
        stoneMat: mats.marbleMat,
        woodMat: mats.darkStoneMat,
        crimsonMat: mats.crimsonLacquerMat,
        warmPaperMat: mats.warmPaperMat,
        roofMat: mats.organicVertexMat,
        lanternMat: mats.goldGlowMat,
      },
      { boxGeo: mats.boxGeo, cylGeo: mats.cylGeo, roofGeo: jadeRoofGeo, octGeo: mats.octGeo },
      0.95
    );
    sanctPav.position.set(-4.8, 0.25, -2.5);
    sanctPav.rotation.y = 0.72;
    isle.add(sanctPav);

    // Grand tilted 4-ring golden-and-jade celestial astrolabe with glowing star nodes
    for (let r = 0; r < 4; r++) {
      const rGeo = new THREE.TorusGeometry(2.6 + r * 1.1, 0.16, 10, 42);
      const ring = new THREE.Mesh(rGeo, r % 2 === 1 ? mats.jadeMat : r === 3 ? mats.goldGlowMat : mats.bronzeMat);
      ring.position.set(4.5, 5.4, 2.0);
      ring.rotation.set(r * 0.45, r * 0.72, 0.2);
      ring.userData.noCollide = true;
      isle.add(ring);
      orreryRings.push(ring);
      disposables.push(rGeo);
    }

    // Orbiting shattered pillar fragments around the observatory rim
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const frag = new THREE.Mesh(mats.boxGeo, mats.marbleMat);
      frag.scale.set(0.9, 2.4 + (s % 2) * 1.2, 0.9);
      frag.position.set(Math.cos(ang) * 13.5, 1.5 + (s % 3) * 1.8, Math.sin(ang) * 12.0);
      frag.rotation.set(0.25 * s, ang, 0.18 * (s % 2 === 0 ? 1 : -1));
      frag.userData.noCollide = true;
      isle.add(frag);
      floatingShards.push(frag);
    }

    group.add(isle);
  }

  // 7. SACRED VAULTED JIUHUAN CHAO (九环朝) SUBTERRANEAN SANCTUARY (behind mortal-sealed-necropolis)
  {
    const tombZ = 336;
    const tombX = pathCenterXAtZ(tombZ) - 44;
    const tombY = groundHeightAt(tombX, tombZ);
    const vault = new THREE.Group();
    vault.position.set(tombX - 11.2, tombY + 0.02, tombZ);

    // Thick basalt masonry floor slab
    const floor = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    floor.scale.set(18.0, 1.6, 14.8);
    floor.position.set(0, -0.78, 0);
    vault.add(floor);

    // Inlaid glowing Bronze-Jade Nine-Ring Floor Medallion
    const medDisc = new THREE.Mesh(mats.cylGeo, mats.stoneMat);
    medDisc.scale.set(7.2, 0.08, 7.2);
    medDisc.position.set(-0.8, 0.03, 0);
    vault.add(medDisc);
    for (const [mr, mMat] of [
      [3.35, mats.bronzeMat],
      [2.45, mats.jadeMat],
      [1.65, mats.bronzeMat],
    ] as Array<[number, THREE.Material]>) {
      const mRingGeo = new THREE.TorusGeometry(mr, 0.06, 6, 40);
      mRingGeo.rotateX(Math.PI * 0.5);
      const mRing = new THREE.Mesh(mRingGeo, mMat);
      mRing.position.set(-0.8, 0.08, 0);
      vault.add(mRing);
      disposables.push(mRingGeo);
    }

    // Enclosed masonry walls & high vaulted roof ceiling
    for (const wz of [-6.6, 6.6]) {
      const wall = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
      wall.scale.set(17.8, 8.8, 1.2);
      wall.position.set(0, 4.2, wz);
      vault.add(wall);
    }
    const backWall = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    backWall.scale.set(1.2, 8.8, 14.6);
    backWall.position.set(-8.4, 4.2, 0);
    vault.add(backWall);

    const roof = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    roof.scale.set(18.4, 1.2, 15.2);
    roof.position.set(0, 8.6, 0);
    vault.add(roof);

    // 8 monumental carved basalt ribs/pillars & overhead vaulted arch beams
    for (const rx of [-5.8, -2.0, 1.8, 5.4]) {
      for (const rz of [-5.8, 5.8]) {
        const pil = new THREE.Mesh(mats.boxGeo, mats.stoneMat);
        pil.scale.set(0.95, 8.4, 0.95);
        pil.position.set(rx, 4.1, rz);
        vault.add(pil);

        const cap = new THREE.Mesh(mats.boxGeo, mats.bronzeMat);
        cap.scale.set(1.2, 0.28, 1.2);
        cap.position.set(rx, 7.6, rz);
        vault.add(cap);
      }
      const beam = new THREE.Mesh(mats.boxGeo, mats.stoneMat);
      beam.scale.set(0.85, 0.72, 12.2);
      beam.position.set(rx, 8.0, 0);
      vault.add(beam);
    }

    // Ornate Bronze-Jade Nine-Ring Orrery Table with tripod legs & hovering star-jade core
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(mats.cylGeo, mats.bronzeMat);
      leg.scale.set(0.28, 1.45, 0.28);
      leg.position.set(-0.8 + Math.cos(ang) * 0.95, 0.68, Math.sin(ang) * 0.95);
      leg.rotation.set(Math.sin(ang) * 0.22, 0, -Math.cos(ang) * 0.22);
      vault.add(leg);
    }
    const dialRim = new THREE.Mesh(mats.cylGeo, mats.bronzeMat);
    dialRim.scale.set(2.9, 0.24, 2.9);
    dialRim.position.set(-0.8, 1.38, 0);
    vault.add(dialRim);

    for (let k = 0; k < 4; k++) {
      const rg = new THREE.TorusGeometry(0.95 + k * 0.42, 0.075, 10, 36);
      const mesh = new THREE.Mesh(rg, k % 2 === 1 ? mats.jadeMat : mats.goldGlowMat);
      mesh.position.set(-0.8, 2.95, 0);
      mesh.rotation.set(k * 0.52, k * 0.78, 0);
      vault.add(mesh);
      orreryRings.push(mesh);
      disposables.push(rg);
    }
    const starCore = new THREE.Mesh(mats.octGeo, mats.jadeMat);
    starCore.scale.setScalar(0.45);
    starCore.position.set(-0.8, 2.95, 0);
    vault.add(starCore);
    lanternFloats.push(starCore);

    // Carved Founder's Cenotaph on stepped dais + flanking bronze incense Ding tripods
    const dais = new THREE.Mesh(mats.boxGeo, mats.stoneMat);
    dais.scale.set(3.2, 0.65, 5.2);
    dais.position.set(-6.0, 0.32, 0);
    vault.add(dais);

    const stele = new THREE.Mesh(mats.boxGeo, mats.marbleMat);
    stele.scale.set(1.15, 3.6, 2.5);
    stele.position.set(-6.0, 2.4, 0);
    vault.add(stele);

    const steleCap = new THREE.Mesh(mats.boxGeo, mats.bronzeMat);
    steleCap.scale.set(1.6, 0.48, 3.1);
    steleCap.position.set(-6.0, 4.35, 0);
    vault.add(steleCap);

    const glyphPanel = new THREE.Mesh(mats.boxGeo, mats.jadeMat);
    glyphPanel.scale.set(0.14, 2.2, 1.15);
    glyphPanel.position.set(-5.36, 2.5, 0);
    vault.add(glyphPanel);

    for (const dz of [-3.4, 3.4]) {
      const ding = buildBronzeDing(mats.bronzeMat, mats.lanternGlowMat, mats.cylGeo, mats.octGeo, 0.95);
      ding.position.set(-5.4, 0.0, dz);
      vault.add(ding);
    }

    // 4 sculpted bronze lotus-bowl braziers with layered flickering flames
    const chamberGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.92 });
    disposables.push(chamberGlowMat);
    for (const [bx, bz] of [
      [3.4, -4.4],
      [3.4, 4.4],
      [-2.2, -4.4],
      [-2.2, 4.4],
    ]) {
      const ding = buildBronzeDing(mats.bronzeMat, chamberGlowMat, mats.cylGeo, mats.octGeo, 0.78);
      ding.position.set(bx, 0.0, bz);
      vault.add(ding);
      lanternFloats.push(ding.children[ding.children.length - 1]);
    }

    // Floating golden dust motes inside the torchlit vault
    const moteMat = new THREE.MeshBasicMaterial({ color: 0xffe5a8, transparent: true, opacity: 0.65 });
    disposables.push(moteMat);
    for (let m = 0; m < 10; m++) {
      const mote = new THREE.Mesh(mats.octGeo, moteMat);
      mote.scale.setScalar(0.08 + (m % 3) * 0.025);
      mote.position.set(-5.0 + (m % 5) * 2.2, 2.1 + (m % 3) * 1.4, ((m * 3.7) % 8.4) - 4.2);
      vault.add(mote);
      lanternFloats.push(mote);
    }

    const vaultLight = new THREE.PointLight(0xffcf88, 12.0, 28, 1.35);
    vaultLight.position.set(-0.8, 4.8, 0);
    vault.add(vaultLight);
    vaultLightRef = vaultLight;

    group.add(vault);
  }

  // 8. PULSE-REACTIVE CLUE STELES for the 5 outer-continent Jiuhuan Chao clues
  const outerClueIds = new Set([
    'clue-east-terrace-sluice',
    'clue-west-watchtower',
    'clue-beastwood-moss',
    'clue-enlightenment-cave',
    'clue-immortal-west-orrery',
  ]);
  for (const clue of ANCIENT_CLUES) {
    if (!outerClueIds.has(clue.id)) continue;
    const cy = groundHeightAt(clue.x, clue.z);
    const steleGroup = new THREE.Group();
    steleGroup.position.set(clue.x, cy, clue.z);

    const base = new THREE.Mesh(mats.boxGeo, mats.stoneMat);
    base.scale.set(1.65, 0.55, 1.05);
    base.position.y = 0.2;
    steleGroup.add(base);

    const stele = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    stele.scale.set(1.1, 2.65, 0.45);
    stele.position.y = 1.65;
    steleGroup.add(stele);

    const cap = new THREE.Mesh(mats.boxGeo, mats.bronzeMat);
    cap.scale.set(1.36, 0.26, 0.68);
    cap.position.y = 3.05;
    steleGroup.add(cap);

    const gMat = new THREE.MeshStandardMaterial({
      color: 0x7ef9e0,
      emissive: 0x2fd6b2,
      emissiveIntensity: 0.45,
      roughness: 0.32,
    });
    const glyph = new THREE.Mesh(mats.octGeo, gMat);
    glyph.scale.set(0.28, 0.44, 0.28);
    glyph.position.y = 3.55;
    steleGroup.add(glyph);
    clueMats.push({ mat: gMat, x: clue.x, z: clue.z });
    disposables.push(gMat);
    group.add(steleGroup);
  }

  // 9. AUTONOMOUS SCULPTED WILDLIFE (4 Jiuse Lu Spirit Deer + 2 multi-tailed Huli Celestial Foxes)
  const agents: WildlifeAgent[] = createWildlifeAgents(
    beastwoodSite.x,
    beastwoodSite.z,
    terracesSite.x,
    terracesSite.z,
    caveSite.x,
    caveSite.z
  );
  const deerRigs: Array<{ root: THREE.Group; head: THREE.Group; legs: THREE.Group[]; tail: THREE.Mesh }> = [];
  const foxRigs: Array<{ root: THREE.Group; tailGroup: THREE.Group; head: THREE.Group; legs: THREE.Group[] }> = [];
  for (const a of agents) {
    if (a.species === 'spirit_deer') {
      const rig = buildSpiritDeerRig(disposables);
      rig.root.position.set(a.x, groundHeightAt(a.x, a.z), a.z);
      rig.root.userData.noCollide = true;
      group.add(rig.root);
      deerRigs.push(rig);
    } else {
      const rig = buildCelestialFoxRig(disposables);
      rig.root.position.set(a.x, groundHeightAt(a.x, a.z), a.z);
      rig.root.userData.noCollide = true;
      group.add(rig.root);
      foxRigs.push(rig);
    }
  }

  function update(
    dt: number,
    elapsed: number,
    brightnessScale: number,
    pulseWaveTimer: number,
    playerX: number,
    playerZ: number,
    playerDashing: boolean
  ) {
    for (let i = 0; i < orreryRings.length; i++) {
      orreryRings[i].rotation.y = elapsed * (0.24 + (i % 4) * 0.12);
      orreryRings[i].rotation.x = Math.sin(elapsed * 0.32 + i * 1.1) * 0.42;
    }
    for (let i = 0; i < lanternFloats.length; i++) {
      lanternFloats[i].position.y += Math.sin(elapsed * 1.9 + i * 1.3) * 0.003;
    }
    for (let i = 0; i < floatingShards.length; i++) {
      floatingShards[i].position.y += Math.sin(elapsed * 0.85 + i * 1.7) * 0.004;
      floatingShards[i].rotation.y += dt * 0.12;
    }
    if (vaultLightRef) {
      vaultLightRef.intensity = (11.2 + Math.sin(elapsed * 4.3) * 0.85 + Math.sin(elapsed * 7.9) * 0.4) * brightnessScale;
    }

    const pulseActive = pulseWaveTimer > 0.3;
    for (let i = 0; i < clueMats.length; i++) {
      const cm = clueMats[i];
      const dist = Math.hypot(playerX - cm.x, playerZ - cm.z);
      const glow =
        dist < 16 ? (pulseActive ? 1.85 : 1.0) : 0.42 + 0.12 * Math.sin(elapsed * 2.1 + i);
      cm.mat.emissiveIntensity = glow * brightnessScale;
    }

    stepWildlifeAgents(agents, dt, elapsed, playerX, playerZ, playerDashing);
    let dIdx = 0;
    let fIdx = 0;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const y = groundHeightAt(a.x, a.z);
      const speed = Math.hypot(a.vx, a.vz);
      if (a.species === 'spirit_deer') {
        const rig = deerRigs[dIdx++];
        rig.root.visible = a.detailTier !== 'dormant';
        if (!rig.root.visible) continue;
        rig.root.position.set(a.x, y, a.z);
        rig.root.rotation.y = a.facingYaw;
        const bob = a.mood === 'grazing' ? -0.35 : Math.sin(elapsed * (3.2 + speed * 1.4) + a.phaseOffset) * 0.07;
        rig.head.rotation.x =
          a.mood === 'grazing' ? 0.58 + Math.sin(elapsed * 1.5 + a.phaseOffset) * 0.12 : bob * 0.45;
        rig.tail.rotation.z = Math.sin(elapsed * 3.1 + a.phaseOffset) * 0.18;
        const stride = speed > 0.25 ? Math.sin(elapsed * (5.2 + speed * 2.0) + a.phaseOffset) * 0.42 : 0;
        for (let l = 0; l < rig.legs.length; l++) {
          rig.legs[l].rotation.x = l === 0 || l === 3 ? stride : -stride;
        }
      } else {
        const rig = foxRigs[fIdx++];
        rig.root.visible = a.detailTier !== 'dormant';
        if (!rig.root.visible) continue;
        rig.root.position.set(a.x, y, a.z);
        rig.root.rotation.y = a.facingYaw;
        rig.tailGroup.rotation.y = Math.sin(elapsed * 3.6 + a.phaseOffset) * 0.28;
        rig.head.rotation.x = a.mood === 'grazing' ? 0.34 : Math.sin(elapsed * 1.8 + a.phaseOffset) * 0.04;
        const stride = speed > 0.22 ? Math.sin(elapsed * (6.2 + speed * 2.4) + a.phaseOffset) * 0.45 : 0;
        for (let l = 0; l < rig.legs.length; l++) {
          rig.legs[l].rotation.x = l === 0 || l === 3 ? stride : -stride;
        }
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
