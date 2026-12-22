import { MYTHIC_SIGHTINGS } from './mythicEcology';
import {
  SECRET_EASTER_EGGS,
  WORLD_PUZZLES,
  activatePuzzlePulse,
} from './puzzlesAndSecrets';
import {
  SPATIAL_FOLD_RINGS,
  THERMAL_PLUMES,
  TRIBULATION_SPIRES,
  evaluateThermalPlumeIntensity,
  evaluateTribulationSpirePhase,
  getRealmMechanic,
} from './realmMechanics';
import { sampleWalkableHeight } from './verticalityData';
import {
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  PLAYER_STEP_UP,
  type CollisionWorld,
} from './collision';
import {
  ANCIENT_CLUES,
  APEX_ALTAR_RADIUS,
  APEX_ALTAR_X,
  APEX_ALTAR_Z,
  CONTINENT_HALF_WIDTH,
  CULTIVATION_STAGES,
  RELIC_SECRETS,
  REALMS,
  SPIRIT_UPDRAFTS,
  WORLD_Z_MAX,
  WORLD_Z_MIN,
  distanceToSoulStreamPath,
  getRealmIndexAtZ,
  groundHeightAt,
  pathCenterXAtZ,
  resolveCultivationStage,
} from './worldData';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export interface PlayerInputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  dashJustPressed: boolean;
  pulseJustPressed: boolean;
  pulseHeld?: boolean;
  pulseChargeReleased?: boolean;
  cameraYaw: number;
}

export interface SimulationEvent {
  type:
    | 'jump'
    | 'cloudStep'
    | 'land'
    | 'pulse'
    | 'dash'
    | 'relic'
    | 'clue'
    | 'sighting'
    | 'realm'
    | 'breakthrough'
    | 'updraft'
    | 'spatialFold'
    | 'thermalBoost'
    | 'tribulationSurge'
    | 'puzzleNode'
    | 'puzzleSolved'
    | 'easterEgg'
    | 'victory';
  realmIndex?: number;
  cultivationStageIndex?: number;
  relicId?: string;
  relicTitle?: string;
  relicInscription?: string;
  clueId?: string;
  clueTitle?: string;
  clueObservation?: string;
  sightingId?: string;
  sightingTitle?: string;
  sightingObservation?: string;
}

export interface SimulationState {
  phase: GamePhase;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingYaw: number;
  grounded: boolean;
  gliding: boolean;
  cloudStepAvailable: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashCooldown: number;
  dashTimer: number;
  pulseCooldown: number;
  pulseWaveTimer: number;
  pulseCharge: number; // 0..1 while holding [F] for a Great Resonance Call
  lastPulseStrength: number; // 0 = tap, 1 = full charged song
  chimeStreak: number;
  chimeStreakTimer: number;
  qi: number;
  maxQi: number;
  scarfSegments: number;
  realmIndex: number;
  highestRealmReached: number;
  cultivationStageIndex: number;
  cultivationStageName: string;
  cultivationChinese: string;
  discoveredRelicIds: string[];
  discoveredClueIds: string[];
  discoveredSightingIds: string[];
  activatedPuzzleNodeIds: string[];
  solvedPuzzleIds: string[];
  discoveredEggIds: string[];
  activeRelicToast: {
    id: string;
    title: string;
    inscription: string;
    timer: number;
  } | null;
  activeRealmBanner: {
    name: string;
    chineseTitle: string;
    subtitle: string;
    rank: string;
    timer: number;
  } | null;
  elapsedSeconds: number;
  strideDistance: number;
  lastStepStride: number;
  inUpdraft: boolean;
  ascendedDivine: boolean;
  foldCooldown: number;
}

const GRAVITY = 23.0;
const GLIDE_GRAVITY = 4.2;
const GLIDE_MAX_FALL = -2.4;
const JUMP_VELOCITY = 11.4;
const MOVE_SPEED = 11.5;
const GLIDE_SPEED = 14.0;
const DASH_SPEED = 24.0;
const DASH_DURATION = 0.24;
const DASH_COOLDOWN = 0.9;
const PULSE_COOLDOWN = 0.75;
const COYOTE_TIME = 0.12;
const JUMP_BUFFER_TIME = 0.12;
const RELIC_DISCOVERY_RADIUS = 5.4;
const PULSE_RELIC_RADIUS = 11.0;

export function createInitialSimulation(
  phase: GamePhase = 'title',
  startRealmIndex = 0,
  startZOverride?: number,
  startXOverride?: number
): SimulationState {
  const clampedRealm = Math.max(0, Math.min(REALMS.length - 1, startRealmIndex));
  const spawnZs = [545, 265, -15, -295, -575, -885, -1165, -1445, -1725];
  const defaultZ = spawnZs[clampedRealm] ?? 545;
  const spawnZ =
    typeof startZOverride === 'number' && Number.isFinite(startZOverride)
      ? Math.max(WORLD_Z_MIN + 4, Math.min(WORLD_Z_MAX, startZOverride))
      : defaultZ;
  const spawnX =
    typeof startXOverride === 'number' && Number.isFinite(startXOverride)
      ? startXOverride
      : pathCenterXAtZ(spawnZ);
  const spawnY = groundHeightAt(spawnX, spawnZ);
  const effectiveRealm = getRealmIndexAtZ(spawnZ);
  const startStage = resolveCultivationStage(effectiveRealm, effectiveRealm * 3, spawnZ, false);
  return {
    phase,
    x: spawnX,
    y: spawnY,
    z: spawnZ,
    vx: 0,
    vy: 0,
    vz: 0,
    facingYaw: 0, // Facing -Z straight toward Village Archway & Divine Peak
    grounded: true,
    gliding: false,
    cloudStepAvailable: true,
    coyoteTimer: COYOTE_TIME,
    jumpBufferTimer: 0,
    dashCooldown: 0,
    dashTimer: 0,
    pulseCooldown: 0,
    pulseWaveTimer: 0,
    pulseCharge: 0,
    lastPulseStrength: 0,
    chimeStreak: 0,
    chimeStreakTimer: 0,
    qi: 100 + startStage.qiBonus,
    maxQi: 100 + startStage.qiBonus,
    scarfSegments: 5 + effectiveRealm * 2,
    realmIndex: effectiveRealm,
    highestRealmReached: effectiveRealm,
    cultivationStageIndex: startStage.index,
    cultivationStageName: startStage.name,
    cultivationChinese: startStage.chinese,
    discoveredRelicIds: [],
    discoveredClueIds: [],
    discoveredSightingIds: [],
    activatedPuzzleNodeIds: [],
    solvedPuzzleIds: [],
    discoveredEggIds: [],
    activeRelicToast: null,
    activeRealmBanner: null,
    elapsedSeconds: 0,
    strideDistance: 0,
    lastStepStride: 0,
    inUpdraft: false,
    ascendedDivine: false,
    foldCooldown: 0,
  };
}

export function stepSimulation(
  state: SimulationState,
  input: PlayerInputState,
  rawDt: number,
  collision?: CollisionWorld | null
): SimulationEvent[] {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const events: SimulationEvent[] = [];

  if (state.phase !== 'playing') {
    return events;
  }

  state.elapsedSeconds += dt;

  // Timers
  const realmMech = getRealmMechanic(state.realmIndex);
  if (state.dashCooldown > 0) state.dashCooldown = Math.max(0, state.dashCooldown - dt);
  if (state.dashTimer > 0) state.dashTimer = Math.max(0, state.dashTimer - dt);
  if (state.pulseCooldown > 0) state.pulseCooldown = Math.max(0, state.pulseCooldown - dt);
  if (state.pulseWaveTimer > 0) state.pulseWaveTimer = Math.max(0, state.pulseWaveTimer - dt);
  if (state.foldCooldown > 0) state.foldCooldown = Math.max(0, state.foldCooldown - dt);
  if (state.chimeStreakTimer > 0) {
    state.chimeStreakTimer = Math.max(0, state.chimeStreakTimer - dt);
    if (state.chimeStreakTimer <= 0) state.chimeStreak = 0;
  }

  if (state.activeRelicToast) {
    state.activeRelicToast.timer -= dt;
    if (state.activeRelicToast.timer <= 0) {
      state.activeRelicToast = null;
    }
  }
  if (state.activeRealmBanner) {
    state.activeRealmBanner.timer -= dt;
    if (state.activeRealmBanner.timer <= 0) {
      state.activeRealmBanner = null;
    }
  }

  // Input buffering for jump
  if (input.jumpJustPressed) {
    state.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else if (state.jumpBufferTimer > 0) {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  if (state.grounded) {
    state.coyoteTimer = COYOTE_TIME;
  } else if (state.coyoteTimer > 0) {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  // Directional movement relative to cameraYaw (cameraYaw=0 looks down -Z)
  let moveForward = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
  let moveRight = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const mag = Math.hypot(moveForward, moveRight);
  if (mag > 0) {
    moveForward /= mag;
    moveRight /= mag;
  }

  // Forward vector in XZ plane for yaw: (-sin(yaw), -cos(yaw))
  // Right vector in XZ plane: (cos(yaw), -sin(yaw))
  const sinY = Math.sin(input.cameraYaw);
  const cosY = Math.cos(input.cameraYaw);
  const wishX = -sinY * moveForward + cosY * moveRight;
  const wishZ = -cosY * moveForward - sinY * moveRight;

  if (mag > 0.05) {
    const targetFacing = Math.atan2(-wishX, -wishZ);
    // Shortest angle interpolation
    let diff = targetFacing - state.facingYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.facingYaw += diff * Math.min(1, dt * 12);
  }

  // Wind Step Dash (Qinggong)
  if (input.dashJustPressed && state.dashCooldown <= 0 && state.qi >= 15) {
    state.dashTimer = DASH_DURATION;
    state.dashCooldown = DASH_COOLDOWN;
    state.qi = Math.max(0, state.qi - 15);
    const dirX = mag > 0.05 ? wishX : -Math.sin(state.facingYaw);
    const dirZ = mag > 0.05 ? wishZ : -Math.cos(state.facingYaw);
    const dSpeed = DASH_SPEED * realmMech.dashSpeedScale;
    state.vx = dirX * dSpeed;
    state.vz = dirZ * dSpeed;
    if (!state.grounded && state.vy < 1.5) {
      state.vy = 2.2;
    }
    events.push({ type: 'dash' });
  }

  // Spirit Pulse & Journey-style Hold-[F] Great Resonance Call
  if (input.pulseHeld && state.pulseCooldown <= 0) {
    state.pulseCharge = Math.min(1, state.pulseCharge + dt * 1.15);
  }
  const shouldReleaseCharged =
    Boolean(input.pulseChargeReleased && state.pulseCharge >= 0.25 && state.pulseCooldown <= 0);

  if (shouldReleaseCharged) {
    const strength = state.pulseCharge;
    state.lastPulseStrength = strength;
    state.pulseCharge = 0;
    state.pulseCooldown = PULSE_COOLDOWN;
    state.pulseWaveTimer = 1.1 + strength * 0.65;
    if (distanceToSoulStreamPath(state.x, state.z) < 12 + strength * 14) {
      state.qi = Math.min(state.maxQi, state.qi + 16 + strength * 22);
    }
    events.push({ type: 'pulse' });
  } else if (input.pulseJustPressed && state.pulseCooldown <= 0) {
    state.lastPulseStrength = 0;
    state.pulseCharge = 0;
    state.pulseCooldown = PULSE_COOLDOWN;
    state.pulseWaveTimer = 1.1;
    if (distanceToSoulStreamPath(state.x, state.z) < 12) {
      state.qi = Math.min(state.maxQi, state.qi + 14);
    }
    events.push({ type: 'pulse' });
  } else if (!input.pulseHeld && state.pulseCharge > 0) {
    state.pulseCharge = 0;
  }

  // Horizontal velocity with gentle downhill slope-surfing flow (Journey-style momentum!)
  if (state.dashTimer <= 0) {
    const stageBonus = CULTIVATION_STAGES[state.cultivationStageIndex]?.speedBonus ?? 0;
    let slopeBonus = 0;
    if (mag > 0.05) {
      const hHere = groundHeightAt(state.x, state.z);
      const hAhead = groundHeightAt(state.x + wishX * 2.0, state.z + wishZ * 2.0);
      const drop = hHere - hAhead;
      if (drop > 0.12) {
        slopeBonus = Math.min(4.8, drop * 2.4);
      }
    }
    const targetSpeed =
      (state.gliding ? GLIDE_SPEED * realmMech.glideSpeedScale : MOVE_SPEED) +
      stageBonus +
      slopeBonus;
    const accel = state.grounded ? 16 : 8.5;
    const targetVx = wishX * targetSpeed;
    const targetVz = wishZ * targetSpeed;
    state.vx += (targetVx - state.vx) * Math.min(1, accel * dt);
    state.vz += (targetVz - state.vz) * Math.min(1, accel * dt);
  }

  // Jump execution with coyote + buffer, plus Cloud-Step mid-air leap unlocked at Foundation Establishment (stage >= 1)
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = JUMP_VELOCITY;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    events.push({ type: 'jump' });
  } else if (
    input.jumpJustPressed &&
    !state.grounded &&
    state.coyoteTimer <= 0 &&
    state.cloudStepAvailable &&
    state.cultivationStageIndex >= 1 &&
    state.qi >= 12
  ) {
    state.vy = 10.6;
    state.qi = Math.max(0, state.qi - 12);
    state.cloudStepAvailable = false;
    state.jumpBufferTimer = 0;
    events.push({ type: 'cloudStep' });
  }

  // Variable jump cut if released early while rising
  if (!input.jumpHeld && state.vy > 4.5 && !state.inUpdraft) {
    state.vy *= 0.65;
  }

  // Check Spirit Updrafts (including bonus updrafts unlocked by solved puzzles!)
  let activeUpdraft: { radius: number; height: number; liftAccel: number } | null = null;
  for (let i = 0; i < SPIRIT_UPDRAFTS.length; i++) {
    const u = SPIRIT_UPDRAFTS[i];
    const dist = Math.hypot(state.x - u.x, state.z - u.z);
    const baseH = groundHeightAt(u.x, u.z);
    if (dist <= u.radius && state.y >= baseH - 2 && state.y <= baseH + u.height) {
      activeUpdraft = u;
      break;
    }
  }
  if (!activeUpdraft && state.solvedPuzzleIds.length > 0) {
    for (let i = 0; i < WORLD_PUZZLES.length; i++) {
      const p = WORLD_PUZZLES[i];
      if (!state.solvedPuzzleIds.includes(p.id)) continue;
      const u = p.unlockUpdraft;
      const dist = Math.hypot(state.x - u.x, state.z - u.z);
      const baseH = groundHeightAt(u.x, u.z);
      if (dist <= u.radius && state.y >= baseH - 2 && state.y <= baseH + u.height) {
        activeUpdraft = u;
        break;
      }
    }
  }
  const wasInUpdraft = state.inUpdraft;
  state.inUpdraft = activeUpdraft !== null;
  if (state.inUpdraft && !wasInUpdraft) {
    events.push({ type: 'updraft' });
  }

  // Realm 5: Spatial Fold Torus Portals — flying/running through folds forward & restores Qi!
  if (state.foldCooldown <= 0 && state.z < -860 && state.z > -1150) {
    for (let i = 0; i < SPATIAL_FOLD_RINGS.length; i++) {
      const fr = SPATIAL_FOLD_RINGS[i];
      const ry = groundHeightAt(fr.x, fr.z) + fr.yOffset;
      if (Math.abs(state.z - fr.z) < 4.5 && Math.hypot(state.x - fr.x, state.y + 1.0 - ry) <= fr.radius) {
        state.foldCooldown = 1.15;
        state.dashTimer = Math.max(state.dashTimer, 0.34);
        const fx = mag > 0.05 ? wishX : -Math.sin(state.facingYaw);
        const fz = mag > 0.05 ? wishZ : -Math.cos(state.facingYaw);
        state.vx = fx * fr.boostSpeed;
        state.vz = fz * fr.boostSpeed;
        state.vy = Math.max(state.vy, fr.liftVelocity);
        state.grounded = false;
        state.cloudStepAvailable = true;
        state.qi = state.maxQi;
        events.push({ type: 'spatialFold' });
        break;
      }
    }
  }

  // Realm 6: Thermal Ash Plumes — cyclical erupting magma vents launch the pilgrim skyward!
  let activeThermal = false;
  if (state.z < -1135 && state.z > -1430) {
    for (let i = 0; i < THERMAL_PLUMES.length; i++) {
      const pl = THERMAL_PLUMES[i];
      const inten = evaluateThermalPlumeIntensity(state.elapsedSeconds, pl);
      if (inten < 0.45) continue;
      const dist = Math.hypot(state.x - pl.x, state.z - pl.z);
      const baseH = groundHeightAt(pl.x, pl.z);
      if (dist <= pl.radius && state.y >= baseH - 2 && state.y <= baseH + pl.maxHeight * inten) {
        activeThermal = true;
        state.vy = Math.min(18.5, state.vy + pl.liftAccel * inten * dt);
        state.qi = Math.min(state.maxQi, state.qi + 48 * dt);
        state.grounded = false;
        state.cloudStepAvailable = true;
        if (state.foldCooldown <= 0) {
          state.foldCooldown = 1.1;
          events.push({ type: 'thermalBoost' });
        }
        break;
      }
    }
  }

  // Realm 7: Lightning-Rod Resonance Spires — Pulse [F] near a charged spire to vault upward!
  if (
    (input.pulseJustPressed || input.pulseChargeReleased) &&
    state.z < -1415 &&
    state.z > -1710 &&
    state.foldCooldown <= 0
  ) {
    for (let i = 0; i < TRIBULATION_SPIRES.length; i++) {
      const sp = TRIBULATION_SPIRES[i];
      const dist = Math.hypot(state.x - sp.x, state.z - sp.z);
      const st = evaluateTribulationSpirePhase(state.elapsedSeconds, sp);
      if (dist <= sp.radius && st.phase === 'ready') {
        state.foldCooldown = 0.85;
        state.vy = sp.boostLift;
        const fx = mag > 0.05 ? wishX : -Math.sin(state.facingYaw);
        const fz = mag > 0.05 ? wishZ : -Math.cos(state.facingYaw);
        state.vx = fx * sp.boostForward;
        state.vz = fz * sp.boostForward;
        state.grounded = false;
        state.cloudStepAvailable = true;
        state.qi = state.maxQi;
        events.push({ type: 'tribulationSurge' });
        break;
      }
    }
  }

  // Qi Glide, Harmonic Lotus Free Flight (Realm 8) & Per-Realm Gravity
  const canFreeFly = realmMech.freeFlight && input.jumpHeld;
  const canGlide =
    !canFreeFly &&
    !state.grounded &&
    input.jumpHeld &&
    state.vy < 1.5 &&
    (realmMech.glideQiScale === 0 || state.qi > 1);
  state.gliding = canGlide || (canFreeFly && !state.grounded);

  if (canFreeFly) {
    state.vy = Math.min(11.5, state.vy + 22 * dt);
    state.grounded = false;
    state.cloudStepAvailable = true;
    state.qi = Math.min(state.maxQi, state.qi + 30 * dt);
  } else if (activeUpdraft) {
    state.vy = Math.min(13.5, state.vy + activeUpdraft.liftAccel * dt);
    state.qi = Math.min(state.maxQi, state.qi + 36 * dt);
    state.grounded = false;
    state.cloudStepAvailable = true;
  } else if (activeThermal) {
    // Lift already applied by thermal vent
  } else if (state.gliding) {
    state.vy = Math.max(GLIDE_MAX_FALL, state.vy - GLIDE_GRAVITY * realmMech.gravityScale * dt);
    state.qi = Math.max(0, state.qi - 16 * realmMech.glideQiScale * dt);
  } else if (!state.grounded) {
    state.vy -= GRAVITY * realmMech.gravityScale * dt;
  }

  // Integrate position
  const prevX = state.x;
  const prevY = state.y;
  const prevZ = state.z;
  state.x += state.vx * dt;
  state.z += state.vz * dt;
  state.y += state.vy * dt;

  // Static world structure collision (buildings, bridges, walls, pillars, trees):
  // slides along obstructions and preserves archways / walk-under spans.
  if (collision) {
    // Resolve horizontal movement at the height the frame started at. Doing this
    // before the vertical sweep means a fast fall onto a bridge deck is still
    // allowed to travel horizontally over it instead of being rejected as if
    // the pilgrim were embedded in its side.
    const resolved = collision.resolveMove(
      prevX,
      prevZ,
      state.x,
      state.z,
      prevY,
      PLAYER_RADIUS,
      PLAYER_STEP_UP,
      PLAYER_HEIGHT
    );
    state.x = resolved.x;
    state.z = resolved.z;
    if (resolved.hitX) state.vx = 0;
    if (resolved.hitZ) state.vz = 0;

    // Swept vertical collision: land on decks/roofs crossed while falling and
    // clamp the head against ceilings crossed while rising. Landing itself is
    // finalised by the floor logic below so the `land` event and grounding
    // state stay consistent.
    const vertical = collision.resolveVertical(
      state.x,
      state.z,
      prevY,
      state.y,
      PLAYER_RADIUS,
      PLAYER_HEIGHT
    );
    state.y = vertical.y;
    if (vertical.hitCeiling && state.vy > 0) {
      state.vy = 0;
    }
  }

  // Wide non-linear continent boundary soft push-back so outer regional loops & provinces are freely explorable
  const pathCx = pathCenterXAtZ(state.z);
  const maxCorridorOffset = CONTINENT_HALF_WIDTH;
  if (state.x < pathCx - maxCorridorOffset) {
    state.x = pathCx - maxCorridorOffset;
    if (state.vx < 0) state.vx = 0;
  } else if (state.x > pathCx + maxCorridorOffset) {
    state.x = pathCx + maxCorridorOffset;
    if (state.vx > 0) state.vx = 0;
  }
  if (state.z > WORLD_Z_MAX - 2) {
    state.z = WORLD_Z_MAX - 2;
    if (state.vz > 0) state.vz = 0;
  } else if (state.z < WORLD_Z_MIN + 4) {
    state.z = WORLD_Z_MIN + 4;
    if (state.vz < 0) state.vz = 0;
  }

  // Terrain & verticality elevated-platform collision (walk under bridges, land on top!)
  const baseTerrainY = groundHeightAt(state.x, state.z);
  let floorY = sampleWalkableHeight(
    state.x,
    state.z,
    state.y,
    baseTerrainY,
    state.solvedPuzzleIds
  );
  if (collision) {
    floorY = collision.sampleSupportHeight(
      state.x,
      state.z,
      state.y,
      floorY,
      PLAYER_RADIUS,
      PLAYER_STEP_UP
    );
  }
  const wasGrounded = state.grounded;

  // Safety rescue if pilgrim drops into Immortal Cloud Sea abyss
  if (state.y < floorY - 12 && zIsAbyss(state.z)) {
    const safeX = pathCenterXAtZ(state.z);
    const safeY = groundHeightAt(safeX, state.z) + 3.5;
    state.x = safeX;
    state.y = safeY;
    state.vx = 0;
    state.vy = 2;
    state.vz = 0;
    state.qi = state.maxQi;
  } else if (state.y <= floorY + 0.05 && state.vy <= 0) {
    state.y = floorY;
    if (!wasGrounded && state.vy < -5) {
      events.push({ type: 'land' });
    }
    state.vy = 0;
    state.grounded = true;
    state.gliding = false;
    state.cloudStepAvailable = true;
  } else if (
    wasGrounded &&
    state.vy <= 0 &&
    state.y > floorY &&
    state.y - floorY <= PLAYER_STEP_UP
  ) {
    // Step down smoothly instead of hovering above a low ledge.
    state.y = floorY;
    state.grounded = true;
    state.gliding = false;
    state.cloudStepAvailable = true;
  } else if (state.y > floorY + 0.35) {
    state.grounded = false;
  }

  // Qi regeneration when grounded or near Soul Stream (+ realm resonance bonus)
  if (state.grounded) {
    const nearStreamBonus = distanceToSoulStreamPath(state.x, state.z) < 8 ? 14 : 0;
    state.qi = Math.min(state.maxQi, state.qi + (26 + nearStreamBonus + realmMech.groundQiBonus) * dt);
  }

  // Track horizontal stride distance for footstep cadence
  const horizSpeed = Math.hypot(state.vx, state.vz);
  if (state.grounded && horizSpeed > 0.6) {
    state.strideDistance += horizSpeed * dt;
  }

  // Check Relic Discovery (closer proximity OR Spirit Pulse resonance radius scaled by realm)
  const pulseActive = state.pulseWaveTimer > 0.4;
  const discoverRadius = (pulseActive ? PULSE_RELIC_RADIUS : RELIC_DISCOVERY_RADIUS) * realmMech.pulseRadiusScale;

  for (let i = 0; i < RELIC_SECRETS.length; i++) {
    const relic = RELIC_SECRETS[i];
    if (state.discoveredRelicIds.includes(relic.id)) continue;
    const dist = Math.hypot(state.x - relic.x, state.z - relic.z);
    if (dist <= discoverRadius) {
      state.discoveredRelicIds.push(relic.id);
      state.maxQi += 8;
      state.qi = state.maxQi;
      state.scarfSegments = 5 + state.discoveredRelicIds.length;
      state.activeRelicToast = {
        id: relic.id,
        title: relic.title,
        inscription: relic.inscription,
        timer: 6.5,
      };
      events.push({
        type: 'relic',
        relicId: relic.id,
        relicTitle: relic.title,
        relicInscription: relic.inscription,
      });
      break;
    }
  }

  // Check Ancient Archaeological Clues (close contemplation or Spirit Pulse resonance)
  const clueRadius = pulseActive ? 12.0 : 4.2;
  for (let i = 0; i < ANCIENT_CLUES.length; i++) {
    const clue = ANCIENT_CLUES[i];
    if (state.discoveredClueIds.includes(clue.id)) continue;
    const dist = Math.hypot(state.x - clue.x, state.z - clue.z);
    if (dist <= clueRadius) {
      state.discoveredClueIds.push(clue.id);
      state.qi = Math.min(state.maxQi, state.qi + 6);
      if (!state.activeRelicToast || pulseActive) {
        state.activeRelicToast = {
          id: clue.id,
          title: clue.title,
          inscription: clue.observation,
          timer: 6.5,
        };
      }
      events.push({
        type: 'clue',
        clueId: clue.id,
        clueTitle: clue.title,
        clueObservation: clue.observation,
      });
      break;
    }
  }

  // Check Mythic Bestiary Sightings (tranquil observation or Spirit Pulse resonance)
  for (let i = 0; i < MYTHIC_SIGHTINGS.length; i++) {
    const s = MYTHIC_SIGHTINGS[i];
    if (state.discoveredSightingIds.includes(s.id)) continue;
    const dist = Math.hypot(state.x - s.x, state.z - s.z);
    const radius = pulseActive ? s.pulseRadius : s.observeRadius;
    if (dist <= radius) {
      state.discoveredSightingIds.push(s.id);
      state.qi = Math.min(state.maxQi, state.qi + 8);
      if (!state.activeRelicToast || pulseActive) {
        state.activeRelicToast = {
          id: s.id,
          title: `${s.title} · ${s.chineseTitle}`,
          inscription: s.observation,
          timer: 6.5,
        };
      }
      events.push({
        type: 'sighting',
        sightingId: s.id,
        sightingTitle: s.title,
        sightingObservation: s.observation,
      });
      break;
    }
  }

  // Silent Resonance Puzzles (Spirit Pulse activates nearby stone light nodes -> bridges/updrafts manifest!)
  if (pulseActive) {
    const pRes = activatePuzzlePulse(
      state.x,
      state.z,
      state.activatedPuzzleNodeIds,
      state.solvedPuzzleIds,
      realmMech.pulseRadiusScale
    );
    if (pRes.solvedPuzzleId) {
      state.qi = state.maxQi;
      events.push({ type: 'puzzleSolved' });
    } else if (pRes.activatedNodeId) {
      state.qi = Math.min(state.maxQi, state.qi + 12);
      events.push({ type: 'puzzleNode' });
    }
  }

  // Silent RMJI-inspired Easter Egg discoveries (no text walls — chime + golden aura!)
  for (let i = 0; i < SECRET_EASTER_EGGS.length; i++) {
    const egg = SECRET_EASTER_EGGS[i];
    if (state.discoveredEggIds.includes(egg.id)) continue;
    const dist = Math.hypot(state.x - egg.x, state.z - egg.z);
    if (dist <= egg.discoverRadius) {
      state.discoveredEggIds.push(egg.id);
      state.maxQi += 5;
      state.qi = state.maxQi;
      events.push({ type: 'easterEgg' });
      break;
    }
  }

  // Realm transition check (audio chime & particles only; no HUD realm indicator)
  const newRealm = getRealmIndexAtZ(state.z);
  if (newRealm !== state.realmIndex) {
    state.realmIndex = newRealm;
    if (newRealm > state.highestRealmReached) {
      state.highestRealmReached = newRealm;
      events.push({ type: 'realm', realmIndex: newRealm });
    }
  }

  // Divine Apex Victory Check
  if (!state.ascendedDivine) {
    const distToApex = Math.hypot(state.x - APEX_ALTAR_X, state.z - APEX_ALTAR_Z);
    if (distToApex <= APEX_ALTAR_RADIUS && state.grounded) {
      state.ascendedDivine = true;
      state.phase = 'gameover';
      events.push({ type: 'victory' });
    }
  }

  // Cultivation Stage Breakthrough Check (Qi Gathering -> Foundation -> Golden Core -> Nascent Soul -> Soul Formation -> Dao Integration -> Almighty Sovereign)
  const resolvedStage = resolveCultivationStage(
    state.highestRealmReached,
    state.discoveredRelicIds.length,
    state.z,
    state.ascendedDivine
  );
  if (resolvedStage.index > state.cultivationStageIndex) {
    const prevBonus = CULTIVATION_STAGES[state.cultivationStageIndex]?.qiBonus ?? 0;
    const deltaQi = Math.max(0, resolvedStage.qiBonus - prevBonus);
    state.cultivationStageIndex = resolvedStage.index;
    state.cultivationStageName = resolvedStage.name;
    state.cultivationChinese = resolvedStage.chinese;
    state.maxQi += deltaQi;
    state.qi = state.maxQi;
    state.scarfSegments = Math.max(state.scarfSegments, 5 + state.discoveredRelicIds.length + resolvedStage.index);
    events.push({ type: 'breakthrough', cultivationStageIndex: resolvedStage.index });
  }

  return events;
}

function zIsAbyss(z: number): boolean {
  return z < -286 && z > -556;
}
