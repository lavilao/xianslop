import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { XianxiaAudioEngine } from './audio';
import { createGrandScenery } from './grandScenery';
import { createPilgrimRig } from './pilgrimBuilder';
import { buildRealmLandmarks } from './realmLandmarks';
import { buildRealmLife } from './realmLife';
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
import { buildFiveRealmsWorld } from './worldBuilder';
import { REALMS, VIGNETTE_SPOTS, getRealmBlendAtZ, groundHeightAt, vignetteAnchorX } from './worldData';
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
  elapsedSeconds: number;
  activeRelicToast: { title: string; inscription: string } | null;
  activeRealmBanner: { name: string; chineseTitle: string; subtitle: string; rank: string } | null;
  muted: boolean;
  progressPercent: number;
  displayMode: DisplayModePreference;
  resolvedRange: ResolvedDynamicRange;
}

export const DEV_ENGINES = new Set<ThreeEngine>();

interface ThreeEngineCallbacks {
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
  private grandScenery: ReturnType<typeof createGrandScenery>;
  private landmarks: ReturnType<typeof buildRealmLandmarks>;
  private realmLife: ReturnType<typeof buildRealmLife>;
  private worldRig: ReturnType<typeof buildFiveRealmsWorld>;
  private pilgrimRig: ReturnType<typeof createPilgrimRig>;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  private sim: SimulationState;

  private keysHeld = new Set<string>();
  private jumpJustPressed = false;
  private dashJustPressed = false;
  private pulseJustPressed = false;
  private cameraYaw = 0;
  private cameraPitch = 0.24;
  private cameraDist = 9.5;
  private devFrameCount = 0;
  private isDraggingCamera = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private camPosCurrent = new THREE.Vector3(0, 5, 558);
  private camLookCurrent = new THREE.Vector3(0, 2, 540);

  private frameId = 0;
  private isTimeoutFrame = false;
  private disposed = false;
  private lastTimeMs = performance.now();
  private elapsed = 0;
  private lastHudEmitMs = 0;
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
  private _ridgeTint = new THREE.Color();
  private _ridgeHaze = new THREE.Color();
  private _playerPos = new THREE.Vector3();
  private _desiredCamPos = new THREE.Vector3();
  private _desiredLook = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    callbacks: ThreeEngineCallbacks,
    initialPhase: GamePhase,
    initialRealmIndex = 0,
    initialSpawnZ?: number,
    initialCamera?: { yaw: number; pitch: number; dist: number }
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.sim = createInitialSimulation(initialPhase, initialRealmIndex, initialSpawnZ);
    document.body.dataset.state = initialPhase;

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
    // Count every pass of the frame, not just the final composer quad.
    this.renderer.info.autoReset = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.rangeProfile.toneMappingExposure;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2('#d99e6c', 0.0085);
    this.scene.fog = this.fog;

    // Studio/World Environment PMREM reflection map on every device (intensity calibrated per SDR/HDR)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = this.rangeProfile.envIntensity;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.25, 1150);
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
    if (initialCamera) {
      this.cameraYaw = initialCamera.yaw;
      this.cameraPitch = initialCamera.pitch;
      this.cameraDist = initialCamera.dist;
      const hd = Math.cos(this.cameraPitch) * this.cameraDist;
      const vo = Math.sin(this.cameraPitch) * this.cameraDist + 2.2;
      const lookLift = Math.sin(Math.max(0, this.cameraPitch)) * this.cameraDist * 0.82;
      const lookAhead = 2.5 + Math.sin(Math.max(0, this.cameraPitch)) * this.cameraDist * 0.55;
      this.camPosCurrent.set(
        this.sim.x + Math.sin(this.cameraYaw) * hd,
        this.sim.y + vo,
        this.sim.z + Math.cos(this.cameraYaw) * hd
      );
      this.camLookCurrent.set(
        this.sim.x - Math.sin(this.cameraYaw) * lookAhead,
        this.sim.y + 1.85 + lookLift,
        this.sim.z - Math.cos(this.cameraYaw) * lookAhead
      );
    }
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);

    // Dev-only hooks: the registry always resolves to the engine that owns the
    // live canvas, so a discarded instance from a React remount can never win.
    if (import.meta.env.DEV) {
      DEV_ENGINES.add(this);
      this.installDevHook();
    }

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

    this.landmarks = buildRealmLandmarks(this.textures);
    this.scene.add(this.landmarks.group);

    this.realmLife = buildRealmLife();
    this.scene.add(this.realmLife.group);

    this.grandScenery = createGrandScenery();
    this.scene.add(this.grandScenery.group);

    // Static scenery is placed without knowing where the story stages sit, so
    // small masses that land inside a stage's airspace are removed here. Wide
    // ridge bands are left alone: only pieces smaller than a house are pruned.
    this.clearStageSightlines(this.worldRig.group, this.landmarks.group, this.grandScenery.group);

    this.soulStream = createSoulStreamSystem();
    this.scene.add(this.soulStream.group);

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
        new THREE.Vector2(width, height),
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

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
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
    // Look follows the pointer over the scene; no button needs to be held.
    canvas.addEventListener('pointerenter', this.onPointerEnter);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
  }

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

    if (this.sim.phase !== 'playing') return;

    if (!this.keysHeld.has(code)) {
      if (code === 'Space') this.jumpJustPressed = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight') this.dashJustPressed = true;
      if (code === 'KeyF' || code === 'KeyE') this.pulseJustPressed = true;
    }
    this.keysHeld.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private onWindowBlur = () => {
    this.keysHeld.clear();
    this.isDraggingCamera = false;
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.isDraggingCamera = false;
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    this.audio.init();
    if (this.sim.phase !== 'playing') return;
    this.isDraggingCamera = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerEnter = (e: PointerEvent) => {
    // Sync the anchor so the first move over the scene is not read as a jump
    // from wherever the pointer last was on the HUD.
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.sim.phase !== 'playing') return;
    const overScene = e.target === this.renderer.domElement;
    if (!overScene && !this.isDraggingCamera) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.cameraYaw -= dx * 0.0038;
    this.cameraPitch = Math.max(-0.1, Math.min(0.85, this.cameraPitch + dy * 0.0032));
  };

  private onPointerUp = () => {
    this.isDraggingCamera = false;
  };

  private onWheel = (e: WheelEvent) => {
    this.cameraDist = Math.max(5.5, Math.min(18, this.cameraDist + e.deltaY * 0.008));
  };

  private onResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer?.setSize(width, height);
    this.bloomPass?.resolution.set(width, height);
  };

  public startGame(): void {
    this.audio.init();
    this.audio.setPaused(false);
    this.keysHeld.clear();
    if (this.sim.phase === 'gameover') {
      this.sim = createInitialSimulation('playing');
    } else {
      this.sim.phase = 'playing';
      this.sim.activeRealmBanner = null;
    }
    this.cameraYaw = 0;
    this.cameraPitch = 0.24;
    this.audio.setRealm(this.sim.realmIndex);
    document.body.dataset.state = 'playing';
    this.callbacks.onPhaseChange('playing');
    this.emitHud(true);
  }

  public restartGame(): void {
    this.audio.init();
    this.audio.setPaused(false);
    this.keysHeld.clear();
    this.sim = createInitialSimulation('playing');
    this.cameraYaw = 0;
    this.cameraPitch = 0.24;
    this.audio.setRealm(0);
    document.body.dataset.state = 'playing';
    this.callbacks.onPhaseChange('playing');
    this.emitHud(true);
  }

  public pauseGame(): void {
    if (this.sim.phase !== 'playing') return;
    this.sim.phase = 'paused';
    this.keysHeld.clear();
    this.audio.setPaused(true);
    document.body.dataset.state = 'paused';
    this.callbacks.onPhaseChange('paused');
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.sim.phase !== 'paused') return;
    this.sim.phase = 'playing';
    this.audio.setPaused(false);
    this.lastTimeMs = performance.now();
    document.body.dataset.state = 'playing';
    this.callbacks.onPhaseChange('playing');
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.keysHeld.clear();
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
    this.devFrameCount += 1;

    const nowMs = performance.now();
    const rawDt = (nowMs - this.lastTimeMs) / 1000;
    this.lastTimeMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.renderer.info.reset();
    this.renderStep(dt);

    // Throttle React HUD updates to <= 10 Hz
    if (nowMs - this.lastHudEmitMs > 110) {
      this.emitHud(false);
    }

    this.scheduleNextTick();
  };

  private renderStep(dt: number): void {
    this.elapsed += dt;

    // Camera keyboard orbit fallback (Q/E or J/L)
    if (this.sim.phase === 'playing') {
      if (this.keysHeld.has('KeyQ') || this.keysHeld.has('KeyJ')) this.cameraYaw += 1.8 * dt;
      if (this.keysHeld.has('KeyR') || this.keysHeld.has('KeyL')) this.cameraYaw -= 1.8 * dt;
      // Camera pitch: T lifts the view, G lowers it (for tall ruins and gates).
      if (this.keysHeld.has('KeyT')) this.cameraPitch = Math.max(-0.15, this.cameraPitch - 1.0 * dt);
      if (this.keysHeld.has('KeyG')) this.cameraPitch = Math.min(1.0, this.cameraPitch + 1.0 * dt);
    }

    const input: PlayerInputState = {
      forward: this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp'),
      backward: this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown'),
      left: this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft'),
      right: this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight'),
      jumpHeld: this.keysHeld.has('Space'),
      jumpJustPressed: this.jumpJustPressed,
      dashJustPressed: this.dashJustPressed,
      pulseJustPressed: this.pulseJustPressed,
      cameraYaw: this.cameraYaw,
    };
    this.jumpJustPressed = false;
    this.dashJustPressed = false;
    this.pulseJustPressed = false;

    const events = stepSimulation(this.sim, input, dt);

    // Handle simulation events -> audio + VFX + trauma shake
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === 'jump') {
        this.audio.playJump();
        this.soulStream.spawnBurst(this.sim.x, this.sim.y, this.sim.z, 0x9efbe6, 8);
      } else if (ev.type === 'land') {
        this.audio.playFootstep();
        this.soulStream.spawnBurst(this.sim.x, this.sim.y, this.sim.z, 0xd9c298, 6);
      } else if (ev.type === 'dash') {
        this.audio.playDash();
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 0.8, this.sim.z, 0x7ef9e0, 14);
        this.trauma = Math.min(1, this.trauma + 0.25);
      } else if (ev.type === 'pulse') {
        this.audio.playSpiritPulse();
        this.soulStream.triggerPulseWave(this.sim.x, this.sim.y, this.sim.z, 0x9efbe6);
      } else if (ev.type === 'relic') {
        this.audio.playRelicAwaken();
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 1.5, this.sim.z, 0xffe08a, 24);
        this.trauma = Math.min(1, this.trauma + 0.22);
      } else if (ev.type === 'realm' && ev.realmIndex !== undefined) {
        this.audio.playRealmAscension(ev.realmIndex);
        this.soulStream.spawnBurst(this.sim.x, this.sim.y + 1.5, this.sim.z, 0xffd875, 28);
      } else if (ev.type === 'breakthrough' && ev.cultivationStageIndex !== undefined) {
        this.audio.playRelicAwaken();
        this.soulStream.triggerPulseWave(this.sim.x, this.sim.y, this.sim.z, 0xffe08a);
        this.trauma = Math.min(1, this.trauma + 0.18);
      } else if (ev.type === 'victory') {
        this.audio.playRealmAscension(4);
        this.soulStream.triggerPulseWave(this.sim.x, this.sim.y, this.sim.z, 0xffe49e);
        document.body.dataset.state = 'gameover';
        this.callbacks.onPhaseChange('gameover');
        this.emitHud(true);
      }
    }

    // Stride-synced footsteps
    if (this.sim.phase === 'playing' && this.sim.strideDistance - this.sim.lastStepStride > 2.6) {
      this.sim.lastStepStride = this.sim.strideDistance;
      this.audio.playFootstep();
    }

    // Wind audio modulation
    if (this.sim.phase === 'playing') {
      this.audio.updateWind(Math.hypot(this.sim.vx, this.sim.vz), this.sim.gliding);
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
      this.rangeProfile.shaderBrightness
    );

    // Update World, Living Inhabitants & Soul Stream particles
    this.worldRig.update(
      this.elapsed,
      this.sim.discoveredRelicIds,
      this.rangeProfile.shaderBrightness,
      this.sim.z
    );
    this.landmarks.update(this.elapsed, this.rangeProfile.shaderBrightness);
    this.realmLife.update(this.elapsed, this.rangeProfile.shaderBrightness);
    this._playerPos.set(this.sim.x, this.sim.y, this.sim.z);
    this.soulStream.update(
      dt,
      this.elapsed,
      this._playerPos,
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
    this.fog.density = rA.fogDensity + (rB.fogDensity - rA.fogDensity) * bt;

    const sunElev = rA.sunElevation + (rB.sunElevation - rA.sunElevation) * bt;
    const starVis = rA.starVisibility + (rB.starVisibility - rA.starVisibility) * bt;
    const spaceMix = rA.spaceMix + (rB.spaceMix - rA.spaceMix) * bt;
    this._sunDir.set(0.26, sunElev, -0.92).normalize();

    this.sunLight.color.copy(this._colSunA);
    this.sunLight.intensity =
      (rA.sunIntensity + (rB.sunIntensity - rA.sunIntensity) * bt) *
      this.rangeProfile.sunMultiplier;
    this.sunLight.position.set(
      this.sim.x + this._sunDir.x * 65,
      this.sim.y + this._sunDir.y * 65,
      this.sim.z + this._sunDir.z * 65
    );
    this.sunLight.target.position.set(this.sim.x, this.sim.y, this.sim.z - 10);

    this.hemiLight.color.copy(this._colHemiSkyA);
    this.hemiLight.groundColor.copy(this._colHemiGndA);
    this.hemiLight.intensity =
      (rA.hemiIntensity + (rB.hemiIntensity - rA.hemiIntensity) * bt) *
      this.rangeProfile.hemiMultiplier;

    // Far horizon: layered ridge bands, pagoda silhouettes, cranes and sun disc
    this._ridgeTint.copy(this._colHemiGndA).multiplyScalar(0.62).lerp(this._colFogA, 0.18);
    this._ridgeHaze.copy(this._colFogA);
    this.grandScenery.update({
      elapsed: this.elapsed,
      camera: this.camera.position,
      playerX: this.sim.x,
      playerY: this.sim.y,
      playerZ: this.sim.z,
      haze: this._ridgeHaze,
      ridge: this._ridgeTint,
      sunColor: this._colSunA,
      sunDir: this._sunDir,
      horizonStrength: 1 - spaceMix * 0.98,
      brightness: 1,
    });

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

    // Camera Framing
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
      const camY = Math.max(floorAtCam + 1.4, this.sim.y + vertOffset);

      // Raising the camera also raises and pushes out the look target, so a
      // high tilt looks over the road ahead instead of steeply down at the
      // player's hat. Without this the near road fills the lower half of frame.
      const lookLift = Math.sin(Math.max(0, this.cameraPitch)) * this.cameraDist * 0.82;
      const lookAhead = 2.5 + Math.sin(Math.max(0, this.cameraPitch)) * this.cameraDist * 0.55;

      this._desiredCamPos.set(camX, camY, camZPos);
      this._desiredLook.set(
        this.sim.x - Math.sin(this.cameraYaw) * lookAhead,
        this.sim.y + 1.85 + lookLift,
        this.sim.z - Math.cos(this.cameraYaw) * lookAhead
      );

      const camDamp = 1 - Math.exp(-9.5 * dt);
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

    const realm = REALMS[this.sim.realmIndex];
    // Verification hooks: live realm, position and renderer cost.
    document.body.dataset.realm = String(this.sim.realmIndex);
    document.body.dataset.playerZ = this.sim.z.toFixed(1);
    let sceneObjects = 0;
    this.scene.traverse(() => { sceneObjects++; });
    const info = this.renderer.info;
    document.body.dataset.stats = JSON.stringify({
      calls: info.render.calls,
      tris: info.render.triangles,
      geos: info.memory.geometries,
      tex: info.memory.textures,
      objs: sceneObjects,
    });
    const progressPercent = Math.max(0, Math.min(100, ((545 - this.sim.z) / (545 - -840)) * 100));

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
      totalRelics: 15,
      discoveredRelicIds: [...this.sim.discoveredRelicIds],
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
      displayMode: this.displayPref,
      resolvedRange: this.rangeProfile.resolved,
    });
  }

  /** Remove small static scenery pieces that stand inside a stage's airspace. */
  private clearStageSightlines(...roots: THREE.Object3D[]): void {
    const stages = VIGNETTE_SPOTS.map((spot) => {
      const x = vignetteAnchorX(spot.id, spot.z) + spot.side * spot.offset;
      return { x, y: groundHeightAt(x, spot.z), z: spot.z };
    });
    const probe = new THREE.Vector3();
    for (const root of roots) {
      const doomed: THREE.Mesh[] = [];
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.geometry) return;
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
        const bs = mesh.geometry.boundingSphere;
        if (!bs) return;
        const scale = Math.max(Math.abs(mesh.scale.x), Math.abs(mesh.scale.y), Math.abs(mesh.scale.z));
        if (bs.radius * scale > 14) return;
        mesh.getWorldPosition(probe);
        for (const st of stages) {
          const dx = probe.x - st.x;
          const dz = probe.z - st.z;
          const dy = probe.y - st.y;
          if (dx * dx + dz * dz < 13 * 13 && Math.abs(dy) < 9) {
            doomed.push(mesh);
            break;
          }
        }
      });
      for (const mesh of doomed) mesh.removeFromParent();
    }
  }

  /**
   * Place the camera at the current pose without waiting for the follow
   * smoothing. Dev captures and the depth probe must both see the same frame.
   */
  private applyCameraNow(): void {
    const horizDist = Math.cos(this.cameraPitch) * this.cameraDist;
    const vertOffset = Math.sin(this.cameraPitch) * this.cameraDist + 2.2;
    const camX = this.sim.x + Math.sin(this.cameraYaw) * horizDist;
    const camZPos = this.sim.z + Math.cos(this.cameraYaw) * horizDist;
    const floorAtCam = groundHeightAt(camX, camZPos);
    const camY = Math.max(floorAtCam + 1.4, this.sim.y + vertOffset);
    const lookLift = Math.sin(Math.max(0, this.cameraPitch)) * this.cameraDist * 0.82;
    const lookAhead = 2.5 + Math.sin(Math.max(0, this.cameraPitch)) * this.cameraDist * 0.55;
    this.camPosCurrent.set(camX, camY, camZPos);
    this.camLookCurrent.set(
      this.sim.x - Math.sin(this.cameraYaw) * lookAhead,
      this.sim.y + 1.85 + lookLift,
      this.sim.z - Math.cos(this.cameraYaw) * lookAhead
    );
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
    this.camera.updateMatrixWorld(true);
  }


  private installDevHook(): void {
    const engine = this;
    const hook = {
      engine,
      get camera() { return engine.camera; },
      get scene() { return engine.scene; },
      get renderer() { return engine.renderer; },
      frames: () => engine.devFrameCount,
      engines: () => DEV_ENGINES.size,
      spots: VIGNETTE_SPOTS.map((v) => {
        const x = vignetteAnchorX(v.id, v.z) + v.side * v.offset;
        return { id: v.id, x, y: groundHeightAt(x, v.z) + 1.6, z: v.z };
      }),
      setPose: (yaw: number, pitch: number) => {
        this.cameraYaw = yaw;
        this.cameraPitch = pitch;
        this.applyCameraNow();
      },
      // Honest frame check: render a small depth pass with the scene
      // override material, read it back, and measure the share of each
      // stage's screen box that is not covered by nearer geometry.
      measureStages: (ids: string[], res = 320) => {
        const cam = this.camera;
        cam.updateMatrixWorld(true);
        cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
        const w = res;
        const h = Math.round((res * 9) / 16);
        const rt = new THREE.WebGLRenderTarget(w, h);
        const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
        const prevOverride = this.scene.overrideMaterial;
        const prevTarget = this.renderer.getRenderTarget();
        this.scene.overrideMaterial = depthMat;
        this.renderer.setRenderTarget(rt);
        this.renderer.render(this.scene, cam);
        const buf = new Uint8Array(w * h * 4);
        this.renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
        this.renderer.setRenderTarget(prevTarget);
        this.scene.overrideMaterial = prevOverride;
        rt.dispose();
        depthMat.dispose();
        const depthAt = (px: number, py: number) => {
          const i = (py * w + px) * 4;
          return buf[i] / 255 + buf[i + 1] / 65025 + buf[i + 2] / 16581375 + buf[i + 3] / 4228250625;
        };
        const project = (v: THREE.Vector3) => {
          const p = v.clone().project(cam);
          return { x: (p.x * 0.5 + 0.5) * w, y: (p.y * 0.5 + 0.5) * h, d: p.z * 0.5 + 0.5, nx: p.x, ny: p.y };
        };
        return ids.map((id) => {
          const spot = VIGNETTE_SPOTS.find((s) => s.id === id)!;
          const bx = vignetteAnchorX(spot.id, spot.z) + spot.side * spot.offset;
          const by = groundHeightAt(bx, spot.z);
          let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minD = 1e9, maxD = -1e9;
          for (const dy of [0.4, 1.4, 2.4, 3.4]) {
            for (const dx of [-2.2, 0, 2.2]) {
              for (const dz of [-2.2, 0, 2.2]) {
                const q = project(new THREE.Vector3(bx + dx, by + dy, spot.z + dz));
                minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
                minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
                minD = Math.min(minD, q.d); maxD = Math.max(maxD, q.d);
              }
            }
          }
          const x0 = Math.max(0, Math.floor(minX)), x1 = Math.min(w - 1, Math.ceil(maxX));
          const y0 = Math.max(0, Math.floor(minY)), y1 = Math.min(h - 1, Math.ceil(maxY));
          let inside = 0, unoccluded = 0;
          if (x1 > x0 && y1 > y0) {
            for (let y = y0; y <= y1; y += 2) {
              for (let x = x0; x <= x1; x += 2) {
                inside++;
                if (depthAt(x, y) >= minD - 0.0015) unoccluded++;
              }
            }
          }
          const boxH = (maxY - minY) * (720 / h);
          const boxW = (maxX - minX) * (1280 / w);
          const onScreen = maxX > 0 && minX < w && maxY > 0 && minY < h;
          const cxPix = Math.floor((Math.max(0, minX) + Math.min(w - 1, maxX)) / 2);
          const cyPix = Math.floor((Math.max(0, minY) + Math.min(h - 1, maxY)) / 2);
          return {
            id,
            inside,
            near: +minD.toFixed(4),
            far: +maxD.toFixed(4),
            centreDepth: +depthAt(cxPix, cyPix).toFixed(4),
            share: inside > 0 ? +(unoccluded / inside).toFixed(2) : 0,
            boxH: Math.round(boxH),
            boxW: Math.round(boxW),
            nx: +(((minX + maxX) / 2 / w) * 2 - 1).toFixed(2),
            ny: +(((minY + maxY) / 2 / h) * 2 - 1).toFixed(2),
            onScreen,
          };
        });
      },
    };
    (window as unknown as { __soulstreamStage?: unknown }).__soulstreamStage = hook;
  }

  public dispose(): void {
    this.disposed = true;
    DEV_ENGINES.delete(this);
    const globalHook = (window as unknown as { __soulstreamStage?: { engine?: unknown } }).__soulstreamStage;
    if (globalHook && globalHook.engine === this) {
      delete (window as unknown as { __soulstreamStage?: unknown }).__soulstreamStage;
    }
    if (this.isTimeoutFrame) {
      clearTimeout(this.frameId);
    } else {
      cancelAnimationFrame(this.frameId);
    }

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('resize', this.onResize);
    this.hdrMediaQuery?.removeEventListener?.('change', this.onHdrMediaChange);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointerenter', this.onPointerEnter);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('wheel', this.onWheel);

    this.audio.dispose();
    this.textures.dispose();
    this.skyRig.dispose();
    this.soulStream.dispose();
    this.grandScenery.dispose();
    this.landmarks.dispose();
    this.realmLife.dispose();
    this.worldRig.dispose();
    this.pilgrimRig.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
