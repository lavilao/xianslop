import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { evaluateAtmosphere } from './atmosphere';
import { CollisionWorld, PLAYER_HEIGHT, PLAYER_RADIUS, PLAYER_STEP_UP } from './collision';
import { XianxiaAudioEngine } from './audio';
import { resolveFootstepSurface } from './musicTheory';
import {
  clearSavedProgress,
  loadProgressFromStorage,
  saveProgressToStorage,
  type SavedPilgrimageProgress,
} from './persistence';
import { createPilgrimRig } from './pilgrimBuilder';
import { createSkyAndCloudSea } from './skyShader';
import {
  createInitialSimulation,
  stepSimulation,
  type GamePhase,
  type PlayerInputState,
  type SimulationState,
} from './simulation';
import { createSoulStreamSystem } from './soulStream';
import { createProceduralTextures } from './textures';
import { createWeatherParticles } from './weatherParticles';
import { buildFiveRealmsWorld } from './worldBuilder';
import { buildWorldInteractions } from './worldInteractions';
import {
  APEX_ALTAR_Z,
  REALMS,
  RELIC_SECRETS,
  SPIRIT_UPDRAFTS,
  findNearestUndiscoveredRelic,
  getRealmBlendAtZ,
  getRealmIndexAtZ,
  groundHeightAt,
  resolveCultivationStage,
} from './worldData';
import {
  detectHdrDisplay,
  getDynamicRangeProfile,
  nextDisplayMode,
  resolveDynamicRange,
  type DisplayModePreference,
  type DynamicRangeProfile,
  type ResolvedDynamicRange,
} from './displayRange';

export interface HudSnapshot {
  phase: GamePhase;
  realmIndex: number;
  realmName: string;
  realmChinese: string;
  cultivationRank: string;
  cultivationStageIndex: number;
  cultivationStageName: string;
  cultivationChinese: string;
  qi: number;
  maxQi: number;
  discoveredCount: number;
  totalRelics: number;
  discoveredRelicIds: string[];
  discoveredClueIds: string[];
  discoveredSightingIds: string[];
  elapsedSeconds: number;
  activeRelicToast: { title: string; inscription: string } | null;
  activeRealmBanner: { name: string; chineseTitle: string; subtitle: string; rank: string } | null;
  muted: boolean;
  progressPercent: number;
  playerX: number;
  playerZ: number;
  displayMode: DisplayModePreference;
  resolvedRange: ResolvedDynamicRange;
}

export interface ThreeEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onPhaseChange: (phase: GamePhase) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class ThreeEngine {
  private container: HTMLElement;
  private callbacks: ThreeEngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private audio: XianxiaAudioEngine;
  private textures: ReturnType<typeof createProceduralTextures>;
  private skyRig: ReturnType<typeof createSkyAndCloudSea>;
  private soulStream: ReturnType<typeof createSoulStreamSystem>;
  private worldRig: ReturnType<typeof buildFiveRealmsWorld>;
  private collisionWorld: CollisionWorld;
  private worldInteractions: ReturnType<typeof buildWorldInteractions>;
  private weatherParticles: ReturnType<typeof createWeatherParticles>;
  private pilgrimRig: ReturnType<typeof createPilgrimRig>;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  private sim: SimulationState;

  private keysHeld = new Set<string>();
  private jumpJustPressed = false;
  private dashJustPressed = false;
  private pulseJustPressed = false;
  private pulseChargeReleased = false;

  private cameraYaw = 0;
  private cameraPitch = 0.24;
  private cameraDist = 9.5;
  private targetCameraYaw = 0;
  private targetCameraPitch = 0.24;
  private targetCameraDist = 9.5;
  private currentFov = 58;

  private canvasFocused = false;
  private isPointerLocked = false;
  private isDraggingCamera = false;
  private hasLastPointer = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private edgeTurnRate = 0;

  private camPosCurrent = new THREE.Vector3(0, 5, 558);
  private camLookCurrent = new THREE.Vector3(0, 2, 540);

  private frameId = 0;
  private isTimeoutFrame = false;
  private disposed = false;
  private lastTimeMs = performance.now();
  private elapsed = 0;
  private lastHudEmitMs = 0;
  private lastSaveMs = 0;
  private trauma = 0;

  private displayPref: DisplayModePreference = 'auto';
  private hardwareHdr = false;
  private rangeProfile: DynamicRangeProfile = getDynamicRangeProfile('sdr');
  private hdrMediaQuery: MediaQueryList | null = null;

  // Pre-allocated scratch math helpers (Zero GC inside loop)
  private _colTopA = new THREE.Color();
  private _colTopB = new THREE.Color();
  private _colHorA = new THREE.Color();
  private _colHorB = new THREE.Color();
  private _colFogA = new THREE.Color();
  private _colFogB = new THREE.Color();
  private _colSunA = new THREE.Color();
  private _colSunB = new THREE.Color();
  private _colHemiSkyA = new THREE.Color();
  private _colHemiSkyB = new THREE.Color();
  private _colHemiGndA = new THREE.Color();
  private _colHemiGndB = new THREE.Color();
  private _sunDir = new THREE.Vector3();
  private _playerPos = new THREE.Vector3();
  private _desiredCamPos = new THREE.Vector3();
  private _desiredLook = new THREE.Vector3();
  private _camForward = new THREE.Vector3();
  private _warmSunTint = new THREE.Color('#ffd08a');
  private _noonTop = new THREE.Color('#2d6db8');
  private _noonHor = new THREE.Color('#b6dcf5');
  private _noonFog = new THREE.Color('#b2cce0');
  private _noonSun = new THREE.Color('#fff4dc');
  private _duskTop = new THREE.Color('#3b285c');
  private _duskHor = new THREE.Color('#f28546');
  private _duskSun = new THREE.Color('#ffb56b');
  private _nightTop = new THREE.Color('#070d21');
  private _nightHor = new THREE.Color('#182747');
  private _nightFog = new THREE.Color('#0f1a33');
  private _moonCol = new THREE.Color('#b6d2ff');
  private timeOfDayOffset = 0.25;

  constructor(
    container: HTMLElement,
    callbacks: ThreeEngineCallbacks,
    initialPhase: GamePhase,
    initialRealmIndex = 0,
    startZOverride?: number,
    startXOverride?: number,
    initialYaw = 0,
    initialPitch?: number,
    initialTodOffset?: number
  ) {
    this.container = container;
    this.callbacks = callbacks;
    if (typeof initialTodOffset === 'number' && Number.isFinite(initialTodOffset)) {
      this.timeOfDayOffset = initialTodOffset;
    }
    this.isSoftwareGl = detectSoftwareWebGL();
    this.sim = createInitialSimulation(initialPhase, initialRealmIndex, startZOverride, startXOverride);
    const hasExplicitSpawnOverride =
      initialRealmIndex !== 0 ||
      typeof startZOverride === 'number' ||
      typeof startXOverride === 'number';
    if (!hasExplicitSpawnOverride) {
      const saved = loadProgressFromStorage();
      if (saved) {
        this.applySavedProgress(saved);
      }
    }
    if (Number.isFinite(initialYaw) && initialYaw !== 0) {
      this.cameraYaw = initialYaw;
      this.targetCameraYaw = initialYaw;
      this.sim.facingYaw = initialYaw;
    }
    if (typeof initialPitch === 'number' && Number.isFinite(initialPitch)) {
      const clampedPitch = Math.max(-0.28, Math.min(0.86, initialPitch));
      this.cameraPitch = clampedPitch;
      this.targetCameraPitch = clampedPitch;
    }
    this.canvasFocused = initialPhase === 'playing';
    document.body.dataset.state = initialPhase;
    document.body.dataset.pointerLock = 'unlocked';

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.hardwareHdr = detectHdrDisplay();
    try {
      const saved = window.localStorage.getItem('soulstream_display_mode');
      if (saved === 'auto' || saved === 'sdr' || saved === 'hdr') {
        this.displayPref = saved;
      }
    } catch {
      // ignore storage errors
    }
    this.rangeProfile = getDynamicRangeProfile(
      resolveDynamicRange(this.displayPref, this.hardwareHdr)
    );
    document.body.dataset.dynamicRange = this.rangeProfile.resolved;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.rangeProfile.toneMappingExposure;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.style.outline = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2('#d99e6c', 0.0085);
    this.scene.fog = this.fog;

    // Studio/World Environment PMREM reflection map on every device (intensity calibrated per SDR/HDR)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = this.rangeProfile.envIntensity;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.25, 880);
    if (initialPhase === 'playing') {
      const horizDist = Math.cos(this.cameraPitch) * this.cameraDist;
      const vertOffset = Math.sin(this.cameraPitch) * this.cameraDist + 2.2;
      this.camPosCurrent.set(
        this.sim.x + Math.sin(this.cameraYaw) * horizDist,
        this.sim.y + vertOffset,
        this.sim.z + Math.cos(this.cameraYaw) * horizDist
      );
      this.camLookCurrent.set(this.sim.x, this.sim.y + 1.85, this.sim.z - 2.5);
    }
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);

    // 3-point warm/cool outdoor lighting rig (single shadow caster)
    this.hemiLight = new THREE.HemisphereLight('#8faac9', '#594230', 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffd49c', 2.3);
    this.sunLight.position.set(35, 55, -20);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      const d = 34;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 150;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Build procedural textures & 3D world
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.skyRig = createSkyAndCloudSea();
    this.scene.add(this.skyRig.mesh);
    this.scene.add(this.skyRig.cloudSea);

    this.worldRig = buildFiveRealmsWorld(this.textures);
    this.scene.add(this.worldRig.group);

    // Bake solid architecture (buildings, gates, bridges, walls, pillars, boulders, spires)
    // into a sparse voxel collision grid. Dynamic/animated objects opt out via userData.noCollide.
    this.collisionWorld = CollisionWorld.fromSceneGraph(this.worldRig.group);
    if (initialPhase === 'playing') {
      // Ensure a restored save point never spawns embedded inside a wall or pillar.
      // Saved progress only stores XZ, so test each candidate at its own terrain
      // height rather than at a stale Y from the pre-collision spawn.
      const free = this.collisionWorld.findFreeSpot(
        this.sim.x,
        this.sim.z,
        groundHeightAt(this.sim.x, this.sim.z),
        PLAYER_RADIUS,
        PLAYER_STEP_UP,
        PLAYER_HEIGHT,
        12,
        groundHeightAt
      );
      if (free) {
        this.sim.x = free.x;
        this.sim.z = free.z;
        this.sim.y = groundHeightAt(free.x, free.z);
      }
    }

    this.worldInteractions = buildWorldInteractions();
    this.scene.add(this.worldInteractions.group);

    this.soulStream = createSoulStreamSystem();
    this.scene.add(this.soulStream.group);

    this.weatherParticles = createWeatherParticles();
    this.scene.add(this.weatherParticles.group);

    this.pilgrimRig = createPilgrimRig(this.textures);
    this.scene.add(this.pilgrimRig.root);
    this.scene.add(this.pilgrimRig.scarfMesh);
    this.scene.add(this.pilgrimRig.contactShadow);

    this.audio = new XianxiaAudioEngine();

    // Post-processing UnrealBloomPass on GPU devices (calibrated per SDR/HDR, skipped on software WebGL)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
        this.rangeProfile.bloomStrength,
        this.rangeProfile.bloomRadius,
        this.rangeProfile.bloomThreshold
      );
      this.composer.addPass(this.bloomPass);
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud(true);
    this.renderStep(0.016);
    this.scheduleNextTick();
  }

  private applySavedProgress(saved: SavedPilgrimageProgress): void {
    this.sim.x = saved.x;
    this.sim.z = saved.z;
    this.sim.y = groundHeightAt(saved.x, saved.z);
    this.sim.elapsedSeconds = saved.elapsedSeconds;
    this.sim.discoveredRelicIds = [...saved.discoveredRelicIds];
    this.sim.discoveredClueIds = [...saved.discoveredClueIds];
    this.sim.discoveredSightingIds = [...saved.discoveredSightingIds];
    const realmIdx = getRealmIndexAtZ(saved.z);
    this.sim.realmIndex = realmIdx;
    this.sim.highestRealmReached = Math.max(saved.highestRealmReached, realmIdx);
    const stage = resolveCultivationStage(
      this.sim.highestRealmReached,
      this.sim.discoveredRelicIds.length,
      saved.z,
      false
    );
    this.sim.cultivationStageIndex = stage.index;
    this.sim.cultivationStageName = stage.name;
    this.sim.cultivationChinese = stage.chinese;
    this.sim.maxQi = 100 + stage.qiBonus + this.sim.discoveredRelicIds.length * 8;
    this.sim.qi = this.sim.maxQi;
    this.sim.scarfSegments = Math.max(
      5,
      5 + this.sim.discoveredRelicIds.length + stage.index
    );
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('focus', this.onWindowFocus);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
    window.addEventListener('resize', this.onResize);

    if (typeof window.matchMedia === 'function') {
      try {
        this.hdrMediaQuery = window.matchMedia('(dynamic-range: high)');
        this.hdrMediaQuery.addEventListener?.('change', this.onHdrMediaChange);
      } catch {
        // ignore unsupported media query
      }
    }

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
  }

  private requestCanvasPointerLock(): void {
    const canvas = this.renderer.domElement;
    try {
      canvas.focus?.();
      if (document.pointerLockElement === canvas) return;
      const maybePromise = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Iframe/headless fallback uses hover mouse-move look
        });
      }
    } catch {
      // Ignore pointer lock rejection
    }
  }

  private exitCanvasPointerLock(): void {
    try {
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // ignore
    }
  }

  private onPointerLockChange = () => {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
    document.body.dataset.pointerLock = this.isPointerLocked ? 'locked' : 'unlocked';
    this.hasLastPointer = false;
    this.edgeTurnRate = 0;
  };

  private onPointerLockError = () => {
    this.isPointerLocked = false;
    document.body.dataset.pointerLock = 'unlocked';
  };

  private onHdrMediaChange = (e: MediaQueryListEvent) => {
    this.hardwareHdr = e.matches;
    this.applyDynamicRangeProfile();
  };

  private applyDynamicRangeProfile(): void {
    const resolved = resolveDynamicRange(this.displayPref, this.hardwareHdr);
    this.rangeProfile = getDynamicRangeProfile(resolved);
    document.body.dataset.dynamicRange = resolved;
    this.renderer.toneMappingExposure = this.rangeProfile.toneMappingExposure;
    this.scene.environmentIntensity = this.rangeProfile.envIntensity;
    if (this.bloomPass) {
      this.bloomPass.strength = this.rangeProfile.bloomStrength;
      this.bloomPass.radius = this.rangeProfile.bloomRadius;
      this.bloomPass.threshold = this.rangeProfile.bloomThreshold;
    }
    this.emitHud(true);
  }

  public setDisplayMode(pref: DisplayModePreference): void {
    this.displayPref = pref;
    try {
      window.localStorage.setItem('soulstream_display_mode', pref);
    } catch {
      // ignore storage errors
    }
    this.applyDynamicRangeProfile();
  }

  public cycleDisplayMode(): DisplayModePreference {
    const next = nextDisplayMode(this.displayPref);
    this.setDisplayMode(next);
    return next;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (this.sim.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.sim.phase === 'playing') {
        this.pauseGame();
      } else if (this.sim.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'KeyV') {
      this.cycleDisplayMode();
      return;
    }

    if (code === 'KeyT' && this.sim.phase === 'playing') {
      this.timeOfDayOffset = (this.timeOfDayOffset + 0.25) % 1;
      return;
    }

    if (this.sim.phase !== 'playing') return;

    if (!this.keysHeld.has(code)) {
      if (code === 'Space') this.jumpJustPressed = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight') this.dashJustPressed = true;
      // Hold [F]/[E] charges the Great Resonance Call; releasing quickly triggers a normal pulse
    }
    this.keysHeld.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    if (this.sim.phase === 'playing' && (code === 'KeyF' || code === 'KeyE') && this.keysHeld.has(code)) {
      if (this.sim.pulseCharge >= 0.25) {
        this.pulseChargeReleased = true;
      } else {
        this.pulseJustPressed = true;
      }
    }
    this.keysHeld.delete(code);
  };

  private onWindowBlur = () => {
    this.keysHeld.clear();
    this.isDraggingCamera = false;
    this.hasLastPointer = false;
    this.edgeTurnRate = 0;
  };

  private onWindowFocus = () => {
    if (this.sim.phase === 'playing') {
      this.canvasFocused = true;
    }
    this.hasLastPointer = false;
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.isDraggingCamera = false;
      this.hasLastPointer = false;
      this.edgeTurnRate = 0;
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    this.audio.init();
    if (this.sim.phase !== 'playing') return;
    this.canvasFocused = true;
    this.isDraggingCamera = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.hasLastPointer = true;
    this.requestCanvasPointerLock();
  };

  private onPointerLeave = () => {
    this.hasLastPointer = false;
    this.edgeTurnRate = 0;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.sim.phase !== 'playing') return;

    const locked = document.pointerLockElement === this.renderer.domElement;
    if (!locked && !this.canvasFocused && !this.isDraggingCamera) return;

    // When unlocked, don't hijack camera while moving over HUD buttons/dialogs unless dragging
    if (!locked && !this.isDraggingCamera) {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, [role="dialog"], a')) {
        this.hasLastPointer = false;
        this.edgeTurnRate = 0;
        return;
      }
    }

    let dx = 0;
    let dy = 0;

    if (locked) {
      dx = Math.max(-160, Math.min(160, e.movementX || 0));
      dy = Math.max(-160, Math.min(160, e.movementY || 0));
      this.edgeTurnRate = 0;
    } else {
      if (this.hasLastPointer) {
        dx = e.clientX - this.lastPointerX;
        dy = e.clientY - this.lastPointerY;
      } else if (Math.abs(e.movementX || 0) < 90 && Math.abs(e.movementY || 0) < 90) {
        dx = e.movementX || 0;
        dy = e.movementY || 0;
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.hasLastPointer = true;

      // Guard first-entry jumps
      dx = Math.max(-90, Math.min(90, dx));
      dy = Math.max(-90, Math.min(90, dy));

      // Gentle edge-panning when unlocked near left/right 10% margins so 360 turning never stalls
      const w = this.container.clientWidth || window.innerWidth || 1;
      const nx = e.clientX / w;
      if (nx < 0.09) {
        this.edgeTurnRate = (0.09 - nx) / 0.09 * 1.45;
      } else if (nx > 0.91) {
        this.edgeTurnRate = -((nx - 0.91) / 0.09) * 1.45;
      } else {
        this.edgeTurnRate = 0;
      }
    }

    if (dx !== 0 || dy !== 0) {
      const yawSens = locked ? 0.0028 : 0.0042;
      const pitchSens = locked ? 0.0022 : 0.0034;
      this.targetCameraYaw -= dx * yawSens;
      this.targetCameraPitch = Math.max(
        -0.08,
        Math.min(0.86, this.targetCameraPitch + dy * pitchSens)
      );
    }
  };

  private onPointerUp = () => {
    this.isDraggingCamera = false;
  };

  private onWheel = (e: WheelEvent) => {
    this.targetCameraDist = Math.max(5.5, Math.min(18, this.targetCameraDist + e.deltaY * 0.008));
  };

  private onResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer?.setSize(width, height);
    this.bloomPass?.resolution.set(
      Math.max(1, Math.floor(width / 2)),
      Math.max(1, Math.floor(height / 2))
    );
  };

  public startGame(): void {
    this.audio.init();
    this.audio.setPaused(false);
    this.keysHeld.clear();
    if (this.sim.phase === 'gameover') {
      clearSavedProgress();
      this.sim = createInitialSimulation('playing');
    } else {
      this.sim.phase = 'playing';
      this.sim.activeRealmBanner = null;
    }
    this.canvasFocused = true;
    this.hasLastPointer = false;
    this.edgeTurnRate = 0;
    this.cameraYaw = 0;
    this.targetCameraYaw = 0;
    this.cameraPitch = 0.24;
    this.targetCameraPitch = 0.24;
    this.audio.setRealm(this.sim.realmIndex);
    document.body.dataset.state = 'playing';
    this.requestCanvasPointerLock();
    this.callbacks.onPhaseChange('playing');
    this.emitHud(true);
  }

  public restartGame(): void {
    this.audio.init();
    this.audio.setPaused(false);
    this.keysHeld.clear();
    this.sim = createInitialSimulation('playing');
    clearSavedProgress();
    this.canvasFocused = true;
    this.hasLastPointer = false;
    this.edgeTurnRate = 0;
    this.cameraYaw = 0;
    this.targetCameraYaw = 0;
    this.cameraPitch = 0.24;
    this.targetCameraPitch = 0.24;
    this.audio.setRealm(0);
    document.body.dataset.state = 'playing';
    this.requestCanvasPointerLock();
    this.callbacks.onPhaseChange('playing');
    this.emitHud(true);
  }

  public pauseGame(): void {
    if (this.sim.phase !== 'playing') return;
    this.sim.phase = 'paused';
    saveProgressToStorage(this.sim);
    this.canvasFocused = false;
    this.hasLastPointer = false;
    this.edgeTurnRate = 0;
    this.keysHeld.clear();
    this.exitCanvasPointerLock();
    this.audio.setPaused(true);
    document.body.dataset.state = 'paused';
    this.callbacks.onPhaseChange('paused');
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.sim.phase !== 'paused') return;
    this.sim.phase = 'playing';
    this.canvasFocused = true;
    this.hasLastPointer = false;
    this.edgeTurnRate = 0;
    this.audio.setPaused(false);
    this.lastTimeMs = performance.now();
    document.body.dataset.state = 'playing';
    this.requestCanvasPointerLock();
    this.callbacks.onPhaseChange('playing');
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.keysHeld.clear();
    this.canvasFocused = false;
    this.hasLastPointer = false;
    this.edgeTurnRate = 0;
    this.exitCanvasPointerLock();
    this.sim = createInitialSimulation('title');
    this.audio.setPaused(true);
    document.body.dataset.state = 'title';
    this.callbacks.onPhaseChange('title');
    this.emitHud(true);
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.emitHud(true);
    return next;
  }

  public triggerSpiritPulse(): void {
    if (this.sim.phase === 'playing') {
      this.pulseJustPressed = true;
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.isTimeoutFrame = true;
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.isTimeoutFrame = true;
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.isTimeoutFrame = true;
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.isTimeoutFrame = true;
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.isTimeoutFrame = false;
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = (nowMs - this.lastTimeMs) / 1000;
    this.lastTimeMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.renderStep(dt);

    // Throttle React HUD updates to <= 10 Hz
    if (nowMs - this.lastHudEmitMs > 110) {
      this.emitHud(false);
    }

    this.scheduleNextTick();
  };

  private renderStep(dt: number): void {
    this.elapsed += dt;

    if (this.sim.phase === 'playing') {
      // Keyboard orbit fallback (Q/R or L) + edge-pan when unlocked
      if (this.keysHeld.has('KeyQ')) this.targetCameraYaw += 1.8 * dt;
      if (this.keysHeld.has('KeyR') || this.keysHeld.has('KeyL')) this.targetCameraYaw -= 1.8 * dt;
      if (!this.isPointerLocked && this.edgeTurnRate !== 0) {
        this.targetCameraYaw += this.edgeTurnRate * dt;
      }
    }

    const lookDamp = 1 - Math.exp(-20 * dt);
    const zoomDamp = 1 - Math.exp(-12 * dt);
    this.cameraYaw += (this.targetCameraYaw - this.cameraYaw) * lookDamp;
    this.cameraPitch += (this.targetCameraPitch - this.cameraPitch) * lookDamp;
    this.cameraDist += (this.targetCameraDist - this.cameraDist) * zoomDamp;

    const input: PlayerInputState = {
      forward: this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp'),
      backward: this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown'),
      left: this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft'),
      right: this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight'),
      jumpHeld: this.keysHeld.has('Space'),
      jumpJustPressed: this.jumpJustPressed,
      dashJustPressed: this.dashJustPressed,
      pulseJustPressed: this.pulseJustPressed,
      pulseHeld: this.keysHeld.has('KeyF') || this.keysHeld.has('KeyE'),
      pulseChargeReleased: this.pulseChargeReleased,
      cameraYaw: this.cameraYaw,
    };
    this.jumpJustPressed = false;
    this.dashJustPressed = false;
    this.pulseJustPressed = false;
    this.pulseChargeReleased = false;

    const events = stepSimulation(this.sim, input, dt, this.collisionWorld);

    // Handle simulation events -> audio + VFX + trauma shake
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === 'jump' || ev.type === 'cloudStep') {
        this.audio.playJump(ev.type === 'cloudStep');
        this.soulStream.spawnBurst(
          this.sim.x,
          this.sim.y,
          this.sim.z,
          ev.type === 'cloudStep' ? 0xffe49e : 0x9efbe6,
          ev.type === 'cloudStep' ? 12 : 8
        );
      } else if (ev.type === 'land') {
        this.audio.playFootstep(resolveFootstepSurface(this.sim.realmIndex, this.sim.x, this.sim.z));
        this.soulStream.spawnBurst(this.sim.x, this.sim.y, this.sim.z, 0xd9c298, 6);
      } else if (ev.type === 'dash') {
        this.audio.playDash();
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 0.8, this.sim.z, 0x7ef9e0, 14);
        this.trauma = Math.min(1, this.trauma + 0.22);
      } else if (ev.type === 'pulse') {
        const strength = this.sim.lastPulseStrength;
        this.audio.playSpiritPulse(strength);
        this.soulStream.triggerPulseWave(
          this.sim.x,
          this.sim.y,
          this.sim.z,
          strength > 0.25 ? 0xffe49e : 0x9efbe6
        );
        if (strength > 0.25) {
          this.soulStream.spawnBurst(this.sim.x, this.sim.y + 1.4, this.sim.z, 0xffe49e, 20);
          this.trauma = Math.min(1, this.trauma + 0.14 * strength);
        }
        const nearestRelic = findNearestUndiscoveredRelic(
          this.sim.x,
          this.sim.z,
          this.sim.discoveredRelicIds
        );
        if (nearestRelic) {
          this.soulStream.spawnGuidingEcho(
            this.sim.x,
            this.sim.y,
            this.sim.z,
            nearestRelic.x,
            groundHeightAt(nearestRelic.x, nearestRelic.z) + 2.5,
            nearestRelic.z
          );
        }
      } else if (ev.type === 'relic') {
        this.audio.playRelicAwaken();
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 1.5, this.sim.z, 0xffe08a, 24);
        this.trauma = Math.min(1, this.trauma + 0.22);
        saveProgressToStorage(this.sim);
      } else if (ev.type === 'clue') {
        this.audio.playSpiritPulse();
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 1.4, this.sim.z, 0x9efbe6, 14);
        saveProgressToStorage(this.sim);
      } else if (ev.type === 'sighting') {
        this.audio.playMythicCall();
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 1.6, this.sim.z, 0xffe49e, 18);
        saveProgressToStorage(this.sim);
      } else if (ev.type === 'realm' && ev.realmIndex !== undefined) {
        this.audio.playRealmAscension(ev.realmIndex);
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 1.5, this.sim.z, 0xffd875, 28);
        saveProgressToStorage(this.sim);
      } else if (ev.type === 'breakthrough' && ev.cultivationStageIndex !== undefined) {
        this.audio.playRelicAwaken();
        this.soulStream.triggerPulseWave(this.sim.x, this.sim.y, this.sim.z, 0xffe08a);
        this.trauma = Math.min(1, this.trauma + 0.18);
        saveProgressToStorage(this.sim);
      } else if (ev.type === 'spatialFold') {
        this.audio.playSpatialFold();
        this.soulStream.triggerPulseWave(this.sim.x, this.sim.y + 1.2, this.sim.z, 0x67e8f9);
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 1.2, this.sim.z, 0x7ef9ff, 22);
        this.trauma = Math.min(1, this.trauma + 0.24);
      } else if (ev.type === 'thermalBoost') {
        this.audio.playThermalLaunch();
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 0.8, this.sim.z, 0xffa64d, 20);
        this.trauma = Math.min(1, this.trauma + 0.16);
      } else if (ev.type === 'tribulationSurge') {
        this.audio.playTribulationChord();
        this.soulStream.triggerPulseWave(this.sim.x, this.sim.y + 1.4, this.sim.z, 0xc4b5fd);
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 1.6, this.sim.z, 0xe9d5ff, 26);
        this.trauma = Math.min(1, this.trauma + 0.28);
      } else if (ev.type === 'puzzleNode') {
        this.audio.playChimeChain(2);
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 1.4, this.sim.z, 0x7ef9e0, 14);
      } else if (ev.type === 'puzzleSolved') {
        this.audio.playRelicAwaken();
        this.soulStream.triggerPulseWave(this.sim.x, this.sim.y + 1.2, this.sim.z, 0xffe49e);
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 1.5, this.sim.z, 0xffe08a, 30);
        this.trauma = Math.min(1, this.trauma + 0.24);
      } else if (ev.type === 'easterEgg') {
        this.audio.playMythicCall();
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 1.5, this.sim.z, 0x4ade80, 24);
        this.trauma = Math.min(1, this.trauma + 0.16);
      } else if (ev.type === 'victory') {
        this.audio.playRealmAscension(REALMS.length - 1);
        this.soulStream.triggerPulseWave(this.sim.x, this.sim.y, this.sim.z, 0xffe49e);
        clearSavedProgress();
        this.exitCanvasPointerLock();
        document.body.dataset.state = 'gameover';
        this.callbacks.onPhaseChange('gameover');
        this.emitHud(true);
      }
    }

    // Periodic throttled auto-save while exploring
    if (this.sim.phase === 'playing') {
      const nowSaveMs = performance.now();
      if (nowSaveMs - this.lastSaveMs > 4000) {
        this.lastSaveMs = nowSaveMs;
        saveProgressToStorage(this.sim);
      }
    }

    // Evaluate dynamic atmosphere, full day/night cycle, weather & wind
    const atmo = evaluateAtmosphere(this.elapsed, this.sim.realmIndex, this.timeOfDayOffset);

    // Stride-synced terrain-matched footsteps & subtle dust/water spray puffs
    if (this.sim.phase === 'playing' && this.sim.strideDistance - this.sim.lastStepStride > 2.6) {
      this.sim.lastStepStride = this.sim.strideDistance;
      const surface = resolveFootstepSurface(this.sim.realmIndex, this.sim.x, this.sim.z);
      this.audio.playFootstep(surface);
      const puffHex = surface === 'water' ? 0x9efbe6 : surface === 'stone' ? 0xcfd6dc : 0xe2cfa8;
      this.soulStream.spawnBurst(this.sim.x, this.sim.y + 0.08, this.sim.z, puffHex, 3);
    }

    // Wind, spirit-rain & adaptive pentatonic music scheduler
    if (this.sim.phase === 'playing') {
      let inUpdraft = false;
      for (let u = 0; u < SPIRIT_UPDRAFTS.length; u++) {
        const up = SPIRIT_UPDRAFTS[u];
        if (Math.hypot(this.sim.x - up.x, this.sim.z - up.z) < up.radius + 1.5) {
          inUpdraft = true;
          break;
        }
      }
      this.audio.updateWind(
        Math.hypot(this.sim.vx, this.sim.vz),
        this.sim.gliding,
        atmo.windStrength,
        atmo.rainGain,
        dt,
        inUpdraft
      );
    }

    // Update Pilgrim 3D Rig
    const floorBelow = groundHeightAt(this.sim.x, this.sim.z);
    this.pilgrimRig.update(
      dt,
      this.elapsed,
      this.sim.x,
      this.sim.y,
      this.sim.z,
      this.sim.vx,
      this.sim.vy,
      this.sim.vz,
      this.sim.facingYaw,
      this.sim.grounded,
      this.sim.gliding,
      this.sim.qi / this.sim.maxQi,
      this.sim.scarfSegments,
      this.sim.realmIndex,
      this.sim.cultivationStageIndex,
      floorBelow,
      this.rangeProfile.shaderBrightness,
      this.sim.pulseWaveTimer,
      this.sim.pulseCharge,
      this.sim.dashTimer > 0
    );

    // Floating Spirit Lantern Chimes -> Qi refill, buoyant uplift & ascending pentatonic streak
    const chimeRes = this.worldInteractions.update(
      dt,
      this.elapsed,
      this.sim.x,
      this.sim.y,
      this.sim.z,
      this.sim.pulseWaveTimer,
      this.sim.lastPulseStrength,
      this.rangeProfile.shaderBrightness
    );
    if (chimeRes.awakenedCount > 0) {
      this.sim.chimeStreak += chimeRes.awakenedCount;
      this.sim.chimeStreakTimer = 5.5;
      this.sim.qi = Math.min(this.sim.maxQi, this.sim.qi + 26 * chimeRes.awakenedCount);
      this.audio.playChimeChain(this.sim.chimeStreak);
      this.soulStream.spawnBurst(
        chimeRes.lastPos.x,
        chimeRes.lastPos.y,
        chimeRes.lastPos.z,
        0xffe49e,
        18
      );
      if (chimeRes.upliftTriggered && !this.sim.grounded) {
        this.sim.vy = Math.max(this.sim.vy, 9.2);
      }
    }

    // Update World, Living Inhabitants, Weather & Soul Stream particles
    this.worldRig.update(
      this.elapsed,
      this.sim.discoveredRelicIds,
      this.rangeProfile.shaderBrightness,
      this.sim.pulseWaveTimer,
      this.sim.x,
      this.sim.z,
      this.sim.dashTimer > 0,
      atmo.windStrength,
      dt,
      atmo.nightFactor,
      this.sim.activatedPuzzleNodeIds,
      this.sim.solvedPuzzleIds,
      this.sim.discoveredEggIds
    );
    this.weatherParticles.update(
      dt,
      this.sim.x,
      this.sim.y,
      this.sim.z,
      atmo,
      this.rangeProfile.shaderBrightness
    );
    this._playerPos.set(this.sim.x, this.sim.y, this.sim.z);
    this.soulStream.update(
      dt,
      this.elapsed,
      this._playerPos,
      this.camera.position,
      this.sim.pulseWaveTimer,
      this.rangeProfile.shaderBrightness
    );

    // Smoothly interpolate sky, fog, and sun lighting between realms
    const camZ = this.sim.phase === 'title' ? 535 : this.sim.z;
    const blend = getRealmBlendAtZ(camZ);
    const rA = blend.a;
    const rB = blend.b;
    const bt = blend.t;

    this._colTopA.set(rA.skyTop);
    this._colTopB.set(rB.skyTop);
    this._colTopA.lerp(this._colTopB, bt);

    this._colHorA.set(rA.skyHorizon);
    this._colHorB.set(rB.skyHorizon);
    this._colHorA.lerp(this._colHorB, bt);

    this._colFogA.set(rA.fogColor);
    this._colFogB.set(rB.fogColor);
    this._colFogA.lerp(this._colFogB, bt);

    this._colSunA.set(rA.sunColor);
    this._colSunB.set(rB.sunColor);
    this._colSunA.lerp(this._colSunB, bt);

    this._colHemiSkyA.set(rA.hemiSky);
    this._colHemiSkyB.set(rB.hemiSky);
    this._colHemiSkyA.lerp(this._colHemiSkyB, bt);

    this._colHemiGndA.set(rA.hemiGround);
    this._colHemiGndB.set(rB.hemiGround);
    this._colHemiGndA.lerp(this._colHemiGndB, bt);

    this.fog.color.copy(this._colFogA);
    this.fog.density =
      (rA.fogDensity + (rB.fogDensity - rA.fogDensity) * bt) * atmo.fogMultiplier;

    const spaceMix = rA.spaceMix + (rB.spaceMix - rA.spaceMix) * bt;
    const baseStarVis = rA.starVisibility + (rB.starVisibility - rA.starVisibility) * bt;
    const starVis = Math.max(baseStarVis, atmo.nightFactor * 0.96);

    // Bold 4-phase Day / Golden Dusk / Moonlit Night / Dawn palette layered outside outer-space realms
    const atmWeight = Math.max(0, 1 - spaceMix * 0.85);
    const sunSin = Math.sin(atmo.sunAngle);
    const sunCos = Math.cos(atmo.sunAngle);
    const dayW = atmo.daylight * atmWeight;
    const duskW = atmo.twilightFactor * atmWeight;
    const nightW = atmo.nightFactor * atmWeight;

    // Bright azure noon vs blazing dusk vs deep moonlit indigo night
    this._colTopA.lerp(this._noonTop, dayW * 0.82);
    this._colHorA.lerp(this._noonHor, dayW * 0.78);
    this._colFogA.lerp(this._noonFog, dayW * 0.72);
    this._colSunA.lerp(this._noonSun, dayW * 0.75);

    this._colTopA.lerp(this._duskTop, duskW * 0.72);
    this._colHorA.lerp(this._duskHor, duskW * 0.82);
    this._colSunA.lerp(this._duskSun, duskW * 0.78);

    this._colTopA.lerp(this._nightTop, nightW * 0.92);
    this._colHorA.lerp(this._nightHor, nightW * 0.9);
    this._colFogA.lerp(this._nightFog, nightW * 0.88);
    this._colSunA.lerp(this._moonCol, nightW * 0.85);

    this.fog.color.copy(this._colFogA);
    this.fog.density =
      (rA.fogDensity + (rB.fogDensity - rA.fogDensity) * bt) *
      atmo.fogMultiplier *
      (1.0 + nightW * 0.14 - dayW * 0.12);

    // Arc the sun across the sky; flip directional light to silver moonlight when sun is below horizon
    const sunElev = Math.max(-0.55, Math.min(0.88, sunSin * 0.78 + 0.08));
    this._sunDir.set(sunCos * 0.62, sunElev, -0.78).normalize();
    const isNightKey = sunElev < -0.05 && atmWeight > 0.2;
    const baseSunInt = rA.sunIntensity + (rB.sunIntensity - rA.sunIntensity) * bt;
    const todLightScale = isNightKey ? 0.56 : 0.78 + dayW * 0.42;

    this.sunLight.color.copy(isNightKey ? this._moonCol : this._colSunA);
    this.sunLight.intensity = baseSunInt * todLightScale * this.rangeProfile.sunMultiplier;
    const keySign = isNightKey ? -1 : 1;
    this.sunLight.position.set(
      this.sim.x + this._sunDir.x * 65 * keySign,
      this.sim.y + Math.max(12, Math.abs(this._sunDir.y) * 65),
      this.sim.z + this._sunDir.z * 65 * (isNightKey ? -1 : 1)
    );
    this.sunLight.target.position.set(this.sim.x, this.sim.y, this.sim.z - 10);

    this.hemiLight.color.copy(this._colHemiSkyA).lerp(this._nightHor, nightW * 0.78);
    this.hemiLight.groundColor.copy(this._colHemiGndA).lerp(this._nightTop, nightW * 0.78);
    this.hemiLight.intensity =
      (rA.hemiIntensity + (rB.hemiIntensity - rA.hemiIntensity) * bt) *
      (1.0 - nightW * 0.56 + dayW * 0.16) *
      this.rangeProfile.hemiMultiplier;
    this.scene.environmentIntensity =
      this.rangeProfile.envIntensity * Math.max(0.18, 1.0 - nightW * 0.72 + dayW * 0.14);

    // Show cloud sea beneath Divine Apex, and keep Outer Space void clear below Shattered Immortal islands
    const cloudOpacity = camZ < -510 ? Math.min(0.75, (-510 - camZ) / 70) : 0.0;
    this.skyRig.update(
      this.elapsed,
      this.camera.position,
      this._colTopA,
      this._colHorA,
      this._colSunA,
      this._sunDir,
      starVis,
      spaceMix,
      cloudOpacity,
      this.rangeProfile.shaderBrightness
    );

    // Dynamic FOV breath during Wind Step & Qi Glide
    const targetFov =
      this.sim.phase === 'playing'
        ? this.sim.dashTimer > 0
          ? 64
          : this.sim.gliding
            ? 61
            : 58
        : 58;
    const fovDamp = 1 - Math.exp(-8 * dt);
    const nextFov = this.currentFov + (targetFov - this.currentFov) * fovDamp;
    if (Math.abs(nextFov - this.currentFov) > 0.015) {
      this.currentFov = nextFov;
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    // Camera Framing with terrain clearance
    if (this.sim.phase === 'title') {
      const swayX = 5.5 + Math.sin(this.elapsed * 0.16) * 4.5;
      const swayY = 7.4 + Math.cos(this.elapsed * 0.22) * 0.9;
      const swayZ = 553.5 + Math.sin(this.elapsed * 0.12) * 3.5;
      this._desiredCamPos.set(swayX, swayY, swayZ);
      this._desiredLook.set(-1.5 + Math.sin(this.elapsed * 0.1) * 2.0, 9.2, 480);
      const camDamp = 1 - Math.exp(-3.5 * dt);
      this.camPosCurrent.lerp(this._desiredCamPos, camDamp);
      this.camLookCurrent.lerp(this._desiredLook, camDamp);
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
    } else {
      const horizDist = Math.cos(this.cameraPitch) * this.cameraDist;
      const vertOffset = Math.sin(this.cameraPitch) * this.cameraDist + 2.2;
      const camX = this.sim.x + Math.sin(this.cameraYaw) * horizDist;
      const camZPos = this.sim.z + Math.cos(this.cameraYaw) * horizDist;
      const floorAtCam = groundHeightAt(camX, camZPos);
      const camY = Math.max(floorAtCam + 1.5, this.sim.y + vertOffset);

      this._desiredCamPos.set(camX, camY, camZPos);
      this._desiredLook.set(
        this.sim.x - Math.sin(this.cameraYaw) * 2.8,
        this.sim.y + 1.85 - Math.sin(this.cameraPitch) * 0.8,
        this.sim.z - Math.cos(this.cameraYaw) * 2.8
      );

      const camDamp = 1 - Math.exp(-12.5 * dt);
      this.camPosCurrent.lerp(this._desiredCamPos, camDamp);
      this.camLookCurrent.lerp(this._desiredLook, camDamp);

      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);

      if (this.trauma > 0.001) {
        const shake = this.trauma * this.trauma * 0.03;
        this.camera.rotation.z += (Math.random() - 0.5) * shake;
        this.camera.rotation.x += (Math.random() - 0.5) * shake;
        this.trauma = Math.max(0, this.trauma - dt * 1.8);
      }
    }

    // Sync 3D Spatial Web Audio listener with camera position & look direction
    if (this.sim.phase === 'playing') {
      this.camera.getWorldDirection(this._camForward);
      this.audio.updateListener(
        this.camera.position.x,
        this.camera.position.y,
        this.camera.position.z,
        this._camForward.x,
        this._camForward.y,
        this._camForward.z
      );
    }

    // Render frame
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private emitHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudEmitMs < 100) return;
    this.lastHudEmitMs = now;

    document.body.dataset.camYaw = this.cameraYaw.toFixed(3);
    document.body.dataset.camPitch = this.cameraPitch.toFixed(3);

    const realm = REALMS[this.sim.realmIndex];
    const progressPercent = Math.max(
      0,
      Math.min(100, ((545 - this.sim.z) / (545 - APEX_ALTAR_Z)) * 100)
    );

    this.callbacks.onHudUpdate({
      phase: this.sim.phase,
      realmIndex: this.sim.realmIndex,
      realmName: realm.name,
      realmChinese: realm.chineseTitle,
      cultivationRank: `${this.sim.cultivationStageName} · ${this.sim.cultivationChinese}`,
      cultivationStageIndex: this.sim.cultivationStageIndex,
      cultivationStageName: this.sim.cultivationStageName,
      cultivationChinese: this.sim.cultivationChinese,
      qi: Math.round(this.sim.qi),
      maxQi: Math.round(this.sim.maxQi),
      discoveredCount: this.sim.discoveredRelicIds.length,
      totalRelics: RELIC_SECRETS.length,
      discoveredRelicIds: [...this.sim.discoveredRelicIds],
      discoveredClueIds: [...this.sim.discoveredClueIds],
      discoveredSightingIds: [...this.sim.discoveredSightingIds],
      elapsedSeconds: Math.round(this.sim.elapsedSeconds),
      activeRelicToast: this.sim.activeRelicToast
        ? {
            title: this.sim.activeRelicToast.title,
            inscription: this.sim.activeRelicToast.inscription,
          }
        : null,
      activeRealmBanner: this.sim.activeRealmBanner
        ? {
            name: this.sim.activeRealmBanner.name,
            chineseTitle: this.sim.activeRealmBanner.chineseTitle,
            subtitle: this.sim.activeRealmBanner.subtitle,
            rank: this.sim.activeRealmBanner.rank,
          }
        : null,
      muted: this.audio.isMuted(),
      progressPercent: Math.round(progressPercent),
      playerX: Math.round(this.sim.x),
      playerZ: Math.round(this.sim.z),
      displayMode: this.displayPref,
      resolvedRange: this.rangeProfile.resolved,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.exitCanvasPointerLock();
    if (this.isTimeoutFrame) {
      clearTimeout(this.frameId);
    } else {
      cancelAnimationFrame(this.frameId);
    }

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('focus', this.onWindowFocus);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    window.removeEventListener('resize', this.onResize);
    this.hdrMediaQuery?.removeEventListener?.('change', this.onHdrMediaChange);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointerleave', this.onPointerLeave);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('wheel', this.onWheel);

    this.audio.dispose();
    this.textures.dispose();
    this.skyRig.dispose();
    this.soulStream.dispose();
    this.weatherParticles.dispose();
    this.worldInteractions.dispose();
    this.worldRig.dispose();
    this.pilgrimRig.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
