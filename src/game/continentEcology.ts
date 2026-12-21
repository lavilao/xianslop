import { resolveDetailTier, type CreatureDetailTier } from './mythicEcology';

export type WildlifeMood = 'grazing' | 'wandering' | 'curious' | 'fleeing';

export interface WildlifeAgent {
  id: string;
  species: 'spirit_deer' | 'celestial_fox';
  homeX: number;
  homeZ: number;
  homeRadius: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facingYaw: number;
  mood: WildlifeMood;
  moodTimer: number;
  targetX: number;
  targetZ: number;
  phaseOffset: number;
  detailTier: CreatureDetailTier;
}

function pseudoRand(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export function createWildlifeAgents(
  beastwoodX: number,
  beastwoodZ: number,
  terracesX: number,
  terracesZ: number,
  caveX: number,
  caveZ: number
): WildlifeAgent[] {
  const agents: WildlifeAgent[] = [];
  // 4 autonomous Spirit Deer roaming the outer eastern Beastwood
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const ox = Math.cos(ang) * 7.5;
    const oz = Math.sin(ang) * 7.5;
    agents.push({
      id: `deer-${i}`,
      species: 'spirit_deer',
      homeX: beastwoodX,
      homeZ: beastwoodZ,
      homeRadius: 16,
      x: beastwoodX + ox,
      z: beastwoodZ + oz,
      vx: 0,
      vz: 0,
      facingYaw: ang,
      mood: i % 2 === 0 ? 'grazing' : 'wandering',
      moodTimer: 3.0 + i * 1.6,
      targetX: beastwoodX - ox * 0.6,
      targetZ: beastwoodZ - oz * 0.6,
      phaseOffset: i * 1.7,
      detailTier: 'dormant',
    });
  }
  // 2 autonomous Celestial Foxes roaming Cloud-Step Rice Hamlets & Cliffside Cave
  agents.push(
    {
      id: 'fox-terraces',
      species: 'celestial_fox',
      homeX: terracesX + 3,
      homeZ: terracesZ + 2,
      homeRadius: 13,
      x: terracesX + 5,
      z: terracesZ + 4,
      vx: 0,
      vz: 0,
      facingYaw: 0.8,
      mood: 'wandering',
      moodTimer: 4.0,
      targetX: terracesX - 4,
      targetZ: terracesZ + 6,
      phaseOffset: 0.4,
      detailTier: 'dormant',
    },
    {
      id: 'fox-cave',
      species: 'celestial_fox',
      homeX: caveX + 2,
      homeZ: caveZ - 1,
      homeRadius: 12,
      x: caveX + 4,
      z: caveZ + 3,
      vx: 0,
      vz: 0,
      facingYaw: -1.2,
      mood: 'grazing',
      moodTimer: 5.0,
      targetX: caveX - 3,
      targetZ: caveZ - 4,
      phaseOffset: 2.3,
      detailTier: 'dormant',
    }
  );
  return agents;
}

/**
 * Pure autonomous wildlife steering tick:
 * - Reacts to pilgrim proximity & dashing (calm regard vs flee vs grazing)
 * - Uses gentle separation between herd members of the same habitat
 * - Deterministic wandering inside home habitat bounds
 */
export function stepWildlifeAgents(
  agents: WildlifeAgent[],
  dt: number,
  elapsed: number,
  playerX: number,
  playerZ: number,
  playerDashing: boolean
): void {
  const clampedDt = Math.min(Math.max(dt, 0), 0.08);
  for (let i = 0; i < agents.length; i++) {
    const a = agents[i];
    const distToPlayer = Math.hypot(playerX - a.x, playerZ - a.z);
    a.detailTier = resolveDetailTier(distToPlayer);
    if (a.detailTier === 'dormant') continue;

    a.moodTimer -= clampedDt;
    const scareRadius = playerDashing ? 16.5 : 8.2;
    const curiousRadius = a.species === 'celestial_fox' ? 14.0 : 12.0;

    if (distToPlayer < scareRadius && (playerDashing || distToPlayer < 5.2)) {
      a.mood = 'fleeing';
      a.moodTimer = 2.6;
      const awayX = a.x - playerX;
      const awayZ = a.z - playerZ;
      const len = Math.hypot(awayX, awayZ) || 1;
      a.targetX = a.homeX + Math.max(-a.homeRadius, Math.min(a.homeRadius, (a.x - a.homeX) + (awayX / len) * 9.0));
      a.targetZ = a.homeZ + Math.max(-a.homeRadius, Math.min(a.homeRadius, (a.z - a.homeZ) + (awayZ / len) * 9.0));
    } else if (a.mood !== 'fleeing' && distToPlayer < curiousRadius) {
      a.mood = 'curious';
    } else if (a.moodTimer <= 0) {
      const pick = pseudoRand(elapsed * 0.7 + i * 19.3 + a.x * 0.13);
      if (pick < 0.42) {
        a.mood = 'grazing';
        a.moodTimer = 3.2 + pseudoRand(i * 7.1 + elapsed) * 3.0;
      } else {
        a.mood = 'wandering';
        a.moodTimer = 4.5 + pseudoRand(i * 11.3 + elapsed) * 3.5;
        const rAng = pseudoRand(elapsed * 1.9 + i * 31.7) * Math.PI * 2;
        const rDist = (0.35 + pseudoRand(elapsed * 0.9 + i * 41.1) * 0.65) * a.homeRadius;
        a.targetX = a.homeX + Math.cos(rAng) * rDist;
        a.targetZ = a.homeZ + Math.sin(rAng) * rDist;
      }
    }

    let desiredVx = 0;
    let desiredVz = 0;

    if (a.mood === 'grazing') {
      desiredVx = 0;
      desiredVz = 0;
    } else if (a.mood === 'curious') {
      // Turn calmly to watch the pilgrim while holding position
      desiredVx = 0;
      desiredVz = 0;
      a.facingYaw = Math.atan2(playerX - a.x, playerZ - a.z);
    } else {
      const toX = a.targetX - a.x;
      const toZ = a.targetZ - a.z;
      const d = Math.hypot(toX, toZ);
      const speed =
        a.mood === 'fleeing'
          ? a.species === 'celestial_fox'
            ? 5.8
            : 4.9
          : a.species === 'celestial_fox'
            ? 2.2
            : 1.65;
      if (d > 0.6) {
        desiredVx = (toX / d) * speed;
        desiredVz = (toZ / d) * speed;
      }
    }

    // Gentle inter-agent separation so deer never overlap inside one another
    for (let j = 0; j < agents.length; j++) {
      if (i === j || agents[j].species !== a.species) continue;
      const sx = a.x - agents[j].x;
      const sz = a.z - agents[j].z;
      const sd = Math.hypot(sx, sz);
      if (sd > 0.05 && sd < 3.4) {
        const push = (3.4 - sd) * 0.65;
        desiredVx += (sx / sd) * push;
        desiredVz += (sz / sd) * push;
      }
    }

    const damp = 1 - Math.exp(-5.0 * clampedDt);
    a.vx += (desiredVx - a.vx) * damp;
    a.vz += (desiredVz - a.vz) * damp;
    a.x += a.vx * clampedDt;
    a.z += a.vz * clampedDt;

    // Soft leash within home habitat radius
    const hd = Math.hypot(a.x - a.homeX, a.z - a.homeZ);
    if (hd > a.homeRadius + 2) {
      a.x = a.homeX + ((a.x - a.homeX) / hd) * (a.homeRadius + 2);
      a.z = a.homeZ + ((a.z - a.homeZ) / hd) * (a.homeRadius + 2);
    }

    const sp = Math.hypot(a.vx, a.vz);
    if (sp > 0.18 && a.mood !== 'curious') {
      a.facingYaw = Math.atan2(a.vx, a.vz);
    }
  }
}
