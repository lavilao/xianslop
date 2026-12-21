// Procedural Xianxia Web Audio Engine: pentatonic harmonic drones, wind resonance, chimes, and footsteps

const REALM_SCALES: number[][] = [
  // 0 Mortal: Warm D major pentatonic (D4, E4, F#4, A4, B4, D5)
  [293.66, 329.63, 369.99, 440.0, 493.88, 587.33],
  // 1 Spiritual: Airy G pentatonic (G4, A4, B4, D5, E5, G5)
  [392.0, 440.0, 493.88, 587.33, 659.25, 783.99],
  // 2 Xuan: Deep C# minor pentatonic (C#4, E4, F#4, G#4, B4, C#5)
  [277.18, 329.63, 369.99, 415.3, 493.88, 554.37],
  // 3 Immortal: Radiant A pentatonic (A4, B4, C#5, E5, F#5, A5)
  [440.0, 493.88, 554.37, 659.25, 739.99, 880.0],
  // 4 Divine: Celestial E major pentatonic (E4, F#4, G#4, B4, C#5, E5)
  [329.63, 369.99, 415.3, 493.88, 554.37, 659.25],
];

const REALM_DRONE_ROOTS = [146.83, 196.0, 138.59, 220.0, 164.81];

export class XianxiaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private spatialSources: Array<{
    panner: PannerNode;
    gain: GainNode;
    osc?: OscillatorNode;
  }> = [];
  private muted = false;
  private initialized = false;
  private currentRealm = 0;

  public init(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.48;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Ambient evolving drone (root + fifth)
      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.08;
      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 460;
      droneGain.connect(droneFilter);
      droneFilter.connect(master);

      const oscA = ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.value = REALM_DRONE_ROOTS[0];
      oscA.connect(droneGain);
      oscA.start();

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.value = REALM_DRONE_ROOTS[0] * 1.5;
      const bSubGain = ctx.createGain();
      bSubGain.gain.value = 0.28;
      oscB.connect(bSubGain);
      bSubGain.connect(droneGain);
      oscB.start();

      this.droneOscA = oscA;
      this.droneOscB = oscB;
      this.droneGain = droneGain;

      // Soft wind noise generator
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
      }
      const windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 340;
      windFilter.Q.value = 1.4;

      const windGain = ctx.createGain();
      windGain.gain.value = 0.14;

      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSource.start();

      this.windFilter = windFilter;
      this.windGain = windGain;

      // Soft spirit-rain noise bed modulated by regional weather
      const rainSource = ctx.createBufferSource();
      rainSource.buffer = noiseBuffer;
      rainSource.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1400;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.0;
      rainSource.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSource.start();
      this.rainGain = rainGain;

      // Localized 3D Spatial PannerNode ambient soundscapes across the five realms
      const spatialSpecs: Array<{
        x: number;
        y: number;
        z: number;
        kind: 'water' | 'chime' | 'abyss';
        vol: number;
        refDist: number;
        maxDist: number;
      }> = [
        // Mortal Riverbend flowing water
        { x: 28, y: 8, z: 468, kind: 'water', vol: 0.14, refDist: 10, maxDist: 90 },
        // Spiritual Mountain waterfall roar
        { x: -16, y: 42, z: 165, kind: 'water', vol: 0.18, refDist: 14, maxDist: 120 },
        // Mortal Market quiet chime drone
        { x: -30, y: 4, z: 496, kind: 'chime', vol: 0.04, refDist: 8, maxDist: 55 },
        // Xuan Yellow Springs hollow current
        { x: 22, y: 74, z: -140, kind: 'water', vol: 0.15, refDist: 14, maxDist: 110 },
        // Xuan Chained Abyssal Peak low seal resonance
        { x: -34, y: 88, z: -222, kind: 'abyss', vol: 0.1, refDist: 12, maxDist: 110 },
      ];

      for (const spec of spatialSpecs) {
        if (typeof ctx.createPanner !== 'function') continue;
        const panner = ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'inverse';
        panner.refDistance = spec.refDist;
        panner.maxDistance = spec.maxDist;
        panner.rolloffFactor = 1.25;
        panner.positionX?.setValueAtTime(spec.x, ctx.currentTime);
        panner.positionY?.setValueAtTime(spec.y, ctx.currentTime);
        panner.positionZ?.setValueAtTime(spec.z, ctx.currentTime);

        const g = ctx.createGain();
        g.gain.value = spec.vol;

        if (spec.kind === 'water') {
          const src = ctx.createBufferSource();
          src.buffer = noiseBuffer;
          src.loop = true;
          const flt = ctx.createBiquadFilter();
          flt.type = 'bandpass';
          flt.frequency.value = spec.z < 0 ? 220 : 520;
          flt.Q.value = 0.9;
          src.connect(flt);
          flt.connect(g);
          g.connect(panner);
          panner.connect(master);
          src.start();
          this.spatialSources.push({ panner, gain: g });
        } else {
          const osc = ctx.createOscillator();
          osc.type = spec.kind === 'abyss' ? 'sawtooth' : 'sine';
          osc.frequency.value = spec.kind === 'abyss' ? 58 : 392;
          const flt = ctx.createBiquadFilter();
          flt.type = 'lowpass';
          flt.frequency.value = spec.kind === 'abyss' ? 160 : 900;
          osc.connect(flt);
          flt.connect(g);
          g.connect(panner);
          panner.connect(master);
          osc.start();
          this.spatialSources.push({ panner, gain: g, osc });
        }
      }

      this.initialized = true;
    } catch {
      // Ignore Web Audio failures on restricted headless environments
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.48, this.ctx.currentTime, 0.06);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setPaused(paused: boolean): void {
    if (!this.ctx || !this.droneGain || !this.windGain) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.setTargetAtTime(paused ? 0.015 : 0.08, now, 0.15);
    this.windGain.gain.setTargetAtTime(paused ? 0.02 : 0.14, now, 0.15);
  }

  public setRealm(realmIndex: number): void {
    this.currentRealm = Math.max(0, Math.min(4, realmIndex));
    if (!this.ctx || !this.droneOscA || !this.droneOscB) return;
    const now = this.ctx.currentTime;
    const root = REALM_DRONE_ROOTS[this.currentRealm];
    this.droneOscA.frequency.setTargetAtTime(root, now, 1.2);
    this.droneOscB.frequency.setTargetAtTime(root * 1.5, now, 1.2);
  }

  public updateWind(speed: number, gliding: boolean, envWind = 0.3, rainIntensity = 0): void {
    if (!this.ctx || !this.windFilter || !this.windGain) return;
    const now = this.ctx.currentTime;
    const targetFreq = 260 + Math.min(18, speed) * 24 + envWind * 210 + (gliding ? 260 : 0);
    const targetGain = 0.08 + envWind * 0.08 + Math.min(1, speed / 20) * 0.14 + (gliding ? 0.12 : 0);
    this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.15);
    this.windGain.gain.setTargetAtTime(targetGain, now, 0.15);
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(Math.max(0, Math.min(0.18, rainIntensity * 0.16)), now, 0.35);
    }
  }

  public updateListener(
    x: number,
    y: number,
    z: number,
    forwardX: number,
    forwardY: number,
    forwardZ: number
  ): void {
    if (!this.ctx || !this.ctx.listener) return;
    const now = this.ctx.currentTime;
    const l = this.ctx.listener;
    if (l.positionX && l.positionY && l.positionZ) {
      l.positionX.setValueAtTime(x, now);
      l.positionY.setValueAtTime(y, now);
      l.positionZ.setValueAtTime(z, now);
    }
    if (l.forwardX && l.forwardY && l.forwardZ) {
      l.forwardX.setValueAtTime(forwardX, now);
      l.forwardY.setValueAtTime(forwardY, now);
      l.forwardZ.setValueAtTime(forwardZ, now);
      l.upX?.setValueAtTime(0, now);
      l.upY?.setValueAtTime(1, now);
      l.upZ?.setValueAtTime(0, now);
    }
  }

  public playFootstep(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const pitch = 95 + (Math.random() - 0.5) * 16;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.07);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playJump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.18);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playDash(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.25);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playSpiritPulse(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const scale = REALM_SCALES[this.currentRealm] || REALM_SCALES[0];
    const freq = scale[Math.floor(Math.random() * scale.length)];
    const now = this.ctx.currentTime;

    // Crystalline Journey-like harmonic chime
    [1, 2].forEach((mult, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq * mult, now);
      gain.gain.setValueAtTime(idx === 0 ? 0.18 : 0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.45);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.5);
    });
  }

  public playRelicAwaken(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const scale = REALM_SCALES[this.currentRealm] || REALM_SCALES[0];
    const now = this.ctx.currentTime;
    [scale[0], scale[2], scale[4]].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.setValueAtTime(0.16, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.2 + i * 0.15);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.09);
      osc.stop(now + 2.4 + i * 0.15);
    });
  }

  public playMythicCall(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const scale = REALM_SCALES[this.currentRealm] || REALM_SCALES[0];
    const now = this.ctx.currentTime;
    [scale[1], scale[4], scale[5] * 2].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.015, now + 1.8);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.setValueAtTime(i === 2 ? 0.09 : 0.12, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.1 + i * 0.2);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.11);
      osc.stop(now + 2.4 + i * 0.2);
    });
  }

  public playRealmAscension(realmIndex: number): void {
    this.setRealm(realmIndex);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const scale = REALM_SCALES[Math.min(4, realmIndex)];
    const now = this.ctx.currentTime;
    [scale[0] * 0.5, scale[0], scale[2], scale[4], scale[5]].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.12);
      gain.gain.setValueAtTime(0.14, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 3.2);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.12);
      osc.stop(now + 3.3);
    });
  }

  public dispose(): void {
    try {
      this.droneOscA?.stop();
      this.droneOscB?.stop();
      for (const s of this.spatialSources) {
        s.osc?.stop();
      }
      this.spatialSources = [];
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.initialized = false;
  }
}
