import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { XianxiaAudioEngine } from './audio';
import { createPilgrimRig } from './pilgrimBuilder';
import { createSkyRig } from './sky';
import { blendedVisualAtZ } from './realmVisuals';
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
import { REALMS, getRealmBlendAtZ, groundHeightAt, pathCenterXAtZ } from './worldData';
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
  private skyRig: ReturnType<typeof createSkyRig>;
  private soulStream: ReturnType<typeof createSoulStreamSystem>;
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
  private isDraggingCamera = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private camPosCurrent = new THREE.Vector3(0, 5, 185);
  private camLookCurrent = new THREE.Vector3(0, 2, 170);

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

  constructor(
    container: HTMLElement,
    callbacks: ThreeEngineCallbacks,
    initialPhase: GamePhase,
    initialRealmIndex = 0
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.sim = createInitialSimulation(initialPhase, initialRealmIndex);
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
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.rangeProfile.toneMappingExposure;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    // Shadows on every device: software GL renders them slowly but correctly,
    // and grounded contact is the single biggest quality factor.
    this.renderer.shadowMap.enabled = true;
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

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.25, 2000);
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
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 160;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Build procedural textures & 3D world
    this.textures = createProceduralTextures();
    this.skyRig = createSkyRig();
    this.scene.add(this.skyRig.group);

    this.worldRig = buildFiveRealmsWorld(this.textures);
    this.scene.add(this.worldRig.group);

    this.soulStream = createSoulStreamSystem();
    this.scene.add(this.soulStream.group);

    this.pilgrimRig = createPilgrimRig(this.textures);
    this.scene.add(this.pilgrimRig.root);
    this.scene.add(this.pilgrimRig.scarfMesh);
    this.scene.add(this.pilgrimRig.contactShadow);

    this.audio = new XianxiaAudioEngine();

    // Post-processing: HDR bloom in linear space, graded at the end (OutputPass
    // applies ACES tone mapping + sRGB; without it the frame would be raw linear).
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
      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud(true);
    this.renderStep(0.016);
    this.scheduleNextTick();

    // Dev-only handle for cinematic QA (teleport between realms).
    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__engine = this;
    }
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

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCamera || this.sim.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.cameraYaw -= dx * 0.0055;
    this.cameraPitch = Math.max(-0.1, Math.min(0.85, this.cameraPitch + dy * 0.0045));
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
      const cfg = REALMS[this.sim.realmIndex];
      this.sim.activeRealmBanner = {
        name: cfg.name,
        chineseTitle: cfg.chineseTitle,
        subtitle: cfg.subtitle,
        rank: cfg.cultivationRank,
        timer: 4.5,
      };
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

    // Camera keyboard orbit fallback (Q/E or J/L)
    if (this.sim.phase === 'playing') {
      if (this.keysHeld.has('KeyQ') || this.keysHeld.has('KeyJ')) this.cameraYaw += 1.8 * dt;
      if (this.keysHeld.has('KeyR') || this.keysHeld.has('KeyL')) this.cameraYaw -= 1.8 * dt;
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
      dt,
      this.elapsed,
      this.sim.z,
      this.sim.discoveredRelicIds,
      this.rangeProfile.shaderBrightness
    );
    this._playerPos.set(this.sim.x, this.sim.y, this.sim.z);
    this.soulStream.update(
      dt,
      this.elapsed,
      this._playerPos,
      this.sim.pulseWaveTimer,
      this.rangeProfile.shaderBrightness
    );

    // Cinematography: fog/hemi/sun colour from realm data, while exposure,
    // bloom and the sun's position come from the blended realm visuals, so
    // crossing a boundary feels like weather slowly changing.
    const camZ = this.sim.phase === 'title' ? 164 : this.sim.z;
    const blend = getRealmBlendAtZ(camZ);
    const rA = blend.a;
    const rB = blend.b;
    const bt = blend.t;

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

    const visual = blendedVisualAtZ(camZ, this._sunDir);

    // Per-realm ACES exposure and bloom (HDR pipeline: grade happens in OutputPass).
    this.renderer.toneMappingExposure = this.rangeProfile.toneMappingExposure * visual.exposure;
    if (this.bloomPass) {
      this.bloomPass.strength = this.rangeProfile.bloomStrength * visual.bloomStrength;
    }

    // Sun follows the player so PCFSoft shadows always cover the action.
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

    // Sky dome self-drives from the player's realm blend (sun disc, clouds,
    // stars, nebula, aurora, moon).
    this.skyRig.update(camZ, this.elapsed);

    // Camera Framing
    if (this.sim.phase === 'title') {
      // Frame the shot through the village paifang gate: camera sits just
      // behind the gate looking down the pilgrim road toward the sect mists.
      const camBaseX = pathCenterXAtZ(191);
      const swayX = camBaseX + 4.4 + Math.sin(this.elapsed * 0.16) * 2.4;
      const swayY = groundHeightAt(camBaseX, 191) + 3.6 + Math.cos(this.elapsed * 0.22) * 0.4;
      const swayZ = 191.5 + Math.sin(this.elapsed * 0.12) * 1.2;
      this._desiredCamPos.set(swayX, swayY, swayZ);
      this._desiredLook.set(
        pathCenterXAtZ(120) - 2 + Math.sin(this.elapsed * 0.1) * 2.0,
        7.5,
        120
      );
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

      this._desiredCamPos.set(camX, camY, camZPos);
      this._desiredLook.set(
        this.sim.x - Math.sin(this.cameraYaw) * 2.5,
        this.sim.y + 1.85,
        this.sim.z - Math.cos(this.cameraYaw) * 2.5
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
    const progressPercent = Math.max(0, Math.min(100, ((176 - this.sim.z) / (176 - -242)) * 100));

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

  public dispose(): void {
    this.disposed = true;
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
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('wheel', this.onWheel);

    this.audio.dispose();
    this.textures.dispose();
    this.soulStream.dispose();
    this.worldRig.dispose();
    this.pilgrimRig.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
