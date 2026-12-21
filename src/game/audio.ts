// Journey-inspired Procedural Xianxia Web Audio Engine:
// - Stereo convolution mountain reverb so flutes, guzheng, bells, and pulses bloom naturally
// - Warm breathing multi-voice pad/Erhu drone smoothly crossfading across the 5 realms
// - Adaptive pentatonic musical phrase scheduler (Guzheng silk plucks, Xiao bamboo flute, Bianzhong bronze bells)
// - Multi-band dynamic wind + glide silk rush + spirit-rain + HRTF 3D spatial ambient emitters
// - Terrain-matched footsteps (earth, stone, water, jade, cosmic void)

import {
  REALM_MUSIC_PROFILES,
  computeDynamicMix,
  pickGuzhengArpeggio,
  pickXiaoPhrase,
  type FootstepSurface,
} from './musicTheory';

function createMountainImpulseResponse(ctx: AudioContext, seconds = 3.2, decay = 2.6): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const len = Math.floor(sampleRate * seconds);
  const ir = ctx.createBuffer(2, len, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      // Soft early mountain reflections + smooth velvet tail
      const early =
        (i === Math.floor(0.032 * sampleRate) ||
          i === Math.floor(0.071 * sampleRate) ||
          i === Math.floor(0.118 * sampleRate))
          ? 0.45
          : 0;
      const white = Math.random() * 2 - 1;
      lp = lp * 0.68 + white * 0.32;
      const env = Math.pow(1 - t, decay) * Math.min(1, i / (sampleRate * 0.015));
      data[i] = lp * env * 0.72 + early * (ch === 0 ? 0.6 : 0.45);
    }
  }
  return ir;
}

export class XianxiaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbBus: ConvolverNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Breathing warm pad / bowed Erhu-like harmonic drone
  private padOscA: OscillatorNode | null = null;
  private padOscB: OscillatorNode | null = null;
  private padOscC: OscillatorNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private padGain: GainNode | null = null;
  private padLfo: OscillatorNode | null = null;

  // Layered wind & spirit-rain atmosphere
  private windLowFilter: BiquadFilterNode | null = null;
  private windLowGain: GainNode | null = null;
  private windHighGain: GainNode | null = null;
  private windHighFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;

  private spatialSources: Array<{
    panner: PannerNode;
    gain: GainNode;
    osc?: OscillatorNode;
  }> = [];

  private muted = false;
  private paused = false;
  private initialized = false;
  private currentRealm = 0;
  private phraseTimer = 2.6;
  private phraseCounter = 1;
  private musicEnergy = 0;

  public init(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master bus with gentle warm compressor/limiter so swells never clip
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 3.2;
      comp.attack.value = 0.015;
      comp.release.value = 0.25;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.62;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.masterGain = master;

      const dryBus = ctx.createGain();
      dryBus.gain.value = 0.88;
      dryBus.connect(master);
      this.dryBus = dryBus;

      // Lush stereo mountain reverb bus
      const reverb = ctx.createConvolver();
      reverb.buffer = createMountainImpulseResponse(ctx, 3.2, 2.7);
      const reverbSend = ctx.createGain();
      reverbSend.gain.value = 0.42;
      const reverbFilter = ctx.createBiquadFilter();
      reverbFilter.type = 'lowpass';
      reverbFilter.frequency.value = 3200;
      reverbSend.connect(reverb);
      reverb.connect(reverbFilter);
      reverbFilter.connect(master);
      this.reverbBus = reverb;
      this.reverbSendGain = reverbSend;

      // Shared pink-tinted noise buffer for wind, rain, water, breath chiff & footsteps
      const bufferSize = ctx.sampleRate * 3;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        output[i] = (b0 + b1 + b2 + white * 0.14) * 0.42;
      }
      this.noiseBuffer = noiseBuffer;

      // Warm three-voice ambient bowed-strings pad (root, fifth, subtle octave shimmer)
      const root = REALM_MUSIC_PROFILES[0].rootHz;
      const padGain = ctx.createGain();
      padGain.gain.value = 0.075;
      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 480;
      padFilter.Q.value = 0.65;
      padGain.connect(padFilter);
      padFilter.connect(dryBus);
      padFilter.connect(reverbSend);

      const padOscA = ctx.createOscillator();
      padOscA.type = 'triangle';
      padOscA.frequency.value = root;
      const gA = ctx.createGain();
      gA.gain.value = 0.52;
      padOscA.connect(gA);
      gA.connect(padGain);

      const padOscB = ctx.createOscillator();
      padOscB.type = 'sine';
      padOscB.frequency.value = root * 1.5;
      const gB = ctx.createGain();
      gB.gain.value = 0.34;
      padOscB.connect(gB);
      gB.connect(padGain);

      const padOscC = ctx.createOscillator();
      padOscC.type = 'sine';
      padOscC.frequency.value = root * 2.004; // slight warm chorus detune
      const gC = ctx.createGain();
      gC.gain.value = 0.22;
      padOscC.connect(gC);
      gC.connect(padGain);

      // Slow breathing filter LFO (~14s cycle)
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.072;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 140;
      lfo.connect(lfoDepth);
      lfoDepth.connect(padFilter.frequency);

      padOscA.start();
      padOscB.start();
      padOscC.start();
      lfo.start();
      this.padOscA = padOscA;
      this.padOscB = padOscB;
      this.padOscC = padOscC;
      this.padFilter = padFilter;
      this.padGain = padGain;
      this.padLfo = lfo;

      // Low valley wind rush
      const windLowSrc = ctx.createBufferSource();
      windLowSrc.buffer = noiseBuffer;
      windLowSrc.loop = true;
      const windLowFilter = ctx.createBiquadFilter();
      windLowFilter.type = 'bandpass';
      windLowFilter.frequency.value = 320;
      windLowFilter.Q.value = 1.25;
      const windLowGain = ctx.createGain();
      windLowGain.gain.value = 0.09;
      windLowSrc.connect(windLowFilter);
      windLowFilter.connect(windLowGain);
      windLowGain.connect(dryBus);
      windLowSrc.start();
      this.windLowFilter = windLowFilter;
      this.windLowGain = windLowGain;

      // High airy silk-glide & altitude whistle wind
      const windHighSrc = ctx.createBufferSource();
      windHighSrc.buffer = noiseBuffer;
      windHighSrc.loop = true;
      const windHighFilter = ctx.createBiquadFilter();
      windHighFilter.type = 'bandpass';
      windHighFilter.frequency.value = 1150;
      windHighFilter.Q.value = 2.4;
      const windHighGain = ctx.createGain();
      windHighGain.gain.value = 0.0;
      windHighSrc.connect(windHighFilter);
      windHighFilter.connect(windHighGain);
      windHighGain.connect(reverbSend);
      windHighSrc.start();
      this.windHighFilter = windHighFilter;
      this.windHighGain = windHighGain;

      // Soft spirit-rain bed
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuffer;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1350;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(dryBus);
      rainSrc.start();
      this.rainGain = rainGain;

      // Localized 3D Spatial HRTF ambient emitters across the five realms
      const spatialSpecs: Array<{
        x: number;
        y: number;
        z: number;
        kind: 'water' | 'chime' | 'abyss';
        vol: number;
        refDist: number;
        maxDist: number;
      }> = [
        { x: 28, y: 8, z: 468, kind: 'water', vol: 0.16, refDist: 10, maxDist: 95 },
        { x: -16, y: 42, z: 165, kind: 'water', vol: 0.2, refDist: 14, maxDist: 125 },
        { x: -30, y: 4, z: 496, kind: 'chime', vol: 0.032, refDist: 8, maxDist: 55 },
        { x: 22, y: 74, z: -140, kind: 'water', vol: 0.16, refDist: 14, maxDist: 115 },
        { x: -34, y: 88, z: -222, kind: 'abyss', vol: 0.095, refDist: 12, maxDist: 115 },
      ];

      for (const spec of spatialSpecs) {
        if (typeof ctx.createPanner !== 'function') continue;
        const panner = ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'inverse';
        panner.refDistance = spec.refDist;
        panner.maxDistance = spec.maxDist;
        panner.rolloffFactor = 1.2;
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
          flt.frequency.value = spec.z < 0 ? 220 : 540;
          flt.Q.value = 0.85;
          src.connect(flt);
          flt.connect(g);
          g.connect(panner);
          panner.connect(dryBus);
          panner.connect(reverbSend);
          src.start();
          this.spatialSources.push({ panner, gain: g });
        } else {
          const osc = ctx.createOscillator();
          osc.type = spec.kind === 'abyss' ? 'sawtooth' : 'sine';
          osc.frequency.value = spec.kind === 'abyss' ? 55 : 440;
          const flt = ctx.createBiquadFilter();
          flt.type = 'lowpass';
          flt.frequency.value = spec.kind === 'abyss' ? 145 : 920;
          osc.connect(flt);
          flt.connect(g);
          g.connect(panner);
          panner.connect(reverbSend);
          osc.start();
          this.spatialSources.push({ panner, gain: g, osc });
        }
      }

      this.initialized = true;
    } catch {
      // Ignore Web Audio failures in restricted headless environments
    }
  }

  // --- Synthesizers ---

  /** Silk-string Guzheng pluck with crisp transient attack + resonant decaying filter */
  private triggerGuzhengNote(freq: number, startTime: number, duration: number, velocity: number): void {
    if (!this.ctx || !this.dryBus || !this.reverbSendGain || this.muted) return;
    const ctx = this.ctx;
    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(0.0001, startTime);
    outGain.gain.linearRampToValueAtTime(0.11 * velocity, startTime + 0.008);
    outGain.gain.exponentialRampToValueAtTime(0.0006, startTime + duration);

    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(Math.min(4800, freq * 6.5), startTime);
    flt.frequency.exponentialRampToValueAtTime(Math.max(260, freq * 1.4), startTime + duration * 0.72);
    flt.Q.value = 1.6;

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(freq * 1.0018, startTime);
    const g2 = ctx.createGain();
    g2.gain.value = 0.24;

    osc1.connect(flt);
    osc2.connect(g2);
    g2.connect(flt);
    flt.connect(outGain);
    outGain.connect(this.dryBus);
    outGain.connect(this.reverbSendGain);

    // Subtle fingernail pluck transient
    if (this.noiseBuffer) {
      const pluck = ctx.createBufferSource();
      pluck.buffer = this.noiseBuffer;
      const pf = ctx.createBiquadFilter();
      pf.type = 'bandpass';
      pf.frequency.value = Math.min(4200, freq * 3.8);
      pf.Q.value = 2.8;
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.045 * velocity, startTime);
      pg.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.032);
      pluck.connect(pf);
      pf.connect(pg);
      pg.connect(outGain);
      pluck.start(startTime);
      pluck.stop(startTime + 0.04);
    }

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);
  }

  /** Breathy Xiao/Dizi bamboo flute note with soft attack, vibrato, chiff, and portamento glide */
  private triggerXiaoNote(
    freq: number,
    startTime: number,
    duration: number,
    velocity: number,
    slideFromRatio?: number
  ): void {
    if (!this.ctx || !this.dryBus || !this.reverbSendGain || this.muted) return;
    const ctx = this.ctx;
    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(0.0001, startTime);
    outGain.gain.linearRampToValueAtTime(0.095 * velocity, startTime + 0.26);
    outGain.gain.setValueAtTime(0.08 * velocity, startTime + duration * 0.65);
    outGain.gain.exponentialRampToValueAtTime(0.0006, startTime + duration + 0.25);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    if (slideFromRatio) {
      osc.frequency.setValueAtTime(freq * slideFromRatio, startTime);
      osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.22);
    } else {
      osc.frequency.setValueAtTime(freq, startTime);
    }

    // Gentle bamboo overtone
    const harm = ctx.createOscillator();
    harm.type = 'triangle';
    harm.frequency.setValueAtTime(freq * 2, startTime);
    const hg = ctx.createGain();
    hg.gain.value = 0.09;

    // Expressive late-onset vibrato
    const vib = ctx.createOscillator();
    vib.type = 'sine';
    vib.frequency.value = 4.6;
    const vibGain = ctx.createGain();
    vibGain.gain.setValueAtTime(0.0, startTime);
    vibGain.gain.linearRampToValueAtTime(freq * 0.0075, startTime + 0.55);
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);
    vibGain.connect(harm.frequency);

    osc.connect(outGain);
    harm.connect(hg);
    hg.connect(outGain);
    outGain.connect(this.dryBus);
    outGain.connect(this.reverbSendGain);

    // Breathy bamboo chiff noise
    if (this.noiseBuffer) {
      const breath = ctx.createBufferSource();
      breath.buffer = this.noiseBuffer;
      const bf = ctx.createBiquadFilter();
      bf.type = 'bandpass';
      bf.frequency.value = Math.min(3600, freq * 2.2);
      bf.Q.value = 4.5;
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, startTime);
      bg.gain.linearRampToValueAtTime(0.022 * velocity, startTime + 0.14);
      bg.gain.exponentialRampToValueAtTime(0.0004, startTime + duration * 0.9);
      breath.connect(bf);
      bf.connect(bg);
      bg.connect(outGain);
      breath.start(startTime);
      breath.stop(startTime + duration + 0.1);
    }

    osc.start(startTime);
    harm.start(startTime);
    vib.start(startTime);
    const stopAt = startTime + duration + 0.3;
    osc.stop(stopAt);
    harm.stop(stopAt);
    vib.stop(stopAt);
  }

  /** Resonant Chinese bronze temple bell / Bianzhong chime with inharmonic metallic partials */
  private triggerBronzeBell(freq: number, startTime: number, duration = 4.2, velocity = 0.7): void {
    if (!this.ctx || !this.dryBus || !this.reverbSendGain || this.muted) return;
    const ctx = this.ctx;
    const partials: Array<[number, number, number]> = [
      [1.0, 0.11, 1.0],
      [2.0, 0.055, 0.72],
      [2.756, 0.032, 0.56],
      [3.98, 0.018, 0.42],
    ];
    for (const [ratio, amp, decayMul] of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, startTime);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(amp * velocity, startTime + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0005, startTime + duration * decayMul);
      osc.connect(g);
      g.connect(this.dryBus);
      g.connect(this.reverbSendGain);
      osc.start(startTime);
      osc.stop(startTime + duration * decayMul + 0.05);
    }
  }

  // --- Public Lifecycle & Reactivity ---

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.62, this.ctx.currentTime, 0.08);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.padGain?.gain.setTargetAtTime(paused ? 0.025 : 0.075, now, 0.25);
    this.windLowGain?.gain.setTargetAtTime(paused ? 0.018 : 0.09, now, 0.2);
    this.windHighGain?.gain.setTargetAtTime(paused ? 0 : 0.01, now, 0.2);
  }

  public setRealm(realmIndex: number): void {
    this.currentRealm = Math.max(0, Math.min(REALM_MUSIC_PROFILES.length - 1, realmIndex));
    if (!this.ctx || !this.padOscA || !this.padOscB || !this.padOscC) return;
    const now = this.ctx.currentTime;
    const root = REALM_MUSIC_PROFILES[this.currentRealm].rootHz;
    this.padOscA.frequency.setTargetAtTime(root, now, 1.8);
    this.padOscB.frequency.setTargetAtTime(root * 1.5, now, 1.8);
    this.padOscC.frequency.setTargetAtTime(root * 2.004, now, 1.8);
    if (this.padFilter) {
      const targetCutoff =
        this.currentRealm === 2 ? 320 : this.currentRealm === 4 || this.currentRealm === 8 ? 780 : 520;
      this.padFilter.frequency.setTargetAtTime(targetCutoff, now, 1.8);
    }
  }

  /**
   * Frame-driven ambient wind, silk glide rush, rain bed, and adaptive pentatonic phrase scheduler.
   */
  public updateWind(
    speed: number,
    gliding: boolean,
    envWind = 0.3,
    rainIntensity = 0,
    dt = 0.016,
    inUpdraft = false
  ): void {
    if (!this.ctx || !this.windLowFilter || !this.windLowGain) return;
    const now = this.ctx.currentTime;
    const mix = computeDynamicMix(speed, gliding, inUpdraft, this.paused, envWind, rainIntensity);
    this.musicEnergy = mix.musicEnergy;

    this.windLowFilter.frequency.setTargetAtTime(mix.windFilterHz, now, 0.16);
    this.windLowGain.gain.setTargetAtTime(mix.windLowGain, now, 0.16);
    if (this.windHighGain && this.windHighFilter) {
      this.windHighGain.gain.setTargetAtTime(mix.windHighGain, now, 0.2);
      this.windHighFilter.frequency.setTargetAtTime(
        980 + mix.musicEnergy * 620 + (inUpdraft ? 340 : 0),
        now,
        0.2
      );
    }
    if (this.padGain) {
      this.padGain.gain.setTargetAtTime(mix.padGain, now, 0.45);
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(mix.rainGain, now, 0.4);
    }

    // Gentle Journey-inspired autonomous musical phrase scheduler
    if (this.paused || this.muted || this.ctx.state !== 'running') return;
    this.phraseTimer -= Math.min(dt, 0.1);
    if (this.phraseTimer <= 0) {
      const profile = REALM_MUSIC_PROFILES[this.currentRealm];
      const seed = this.phraseCounter++ * 3.17 + this.currentRealm * 11.3;
      const roll = Math.sin(seed * 4.31) * 0.5 + 0.5;

      if (roll < 0.44) {
        // Guzheng cascading arpeggio
        const notes = pickGuzhengArpeggio(this.currentRealm, seed, this.musicEnergy);
        for (const n of notes) {
          this.triggerGuzhengNote(n.freq, now + n.delaySec, n.durationSec, n.velocity);
        }
      } else if (roll < 0.78) {
        // Lyrical Xiao bamboo flute phrase accompanied by one soft bass bell
        const notes = pickXiaoPhrase(this.currentRealm, seed);
        for (const n of notes) {
          this.triggerXiaoNote(n.freq, now + n.delaySec, n.durationSec, n.velocity, n.slideFromRatio);
        }
        if (profile.weights.bell > 0.5) {
          this.triggerBronzeBell(profile.rootHz * 2, now, 4.6, 0.32 * profile.weights.bell);
        }
      } else {
        // Quiet contemplative temple bell punctuation + delicate high jade pluck
        const bellFreq = profile.scale[Math.floor((roll * 17) % 5)];
        this.triggerBronzeBell(bellFreq, now, 5.2, 0.48 * profile.weights.bell);
        this.triggerGuzhengNote(profile.scale[profile.scale.length - 2], now + 0.65, 2.4, 0.42);
      }

      const span = profile.phraseIntervalMax - profile.phraseIntervalMin;
      const speedBias = 1.0 - this.musicEnergy * 0.25;
      this.phraseTimer =
        (profile.phraseIntervalMin + Math.random() * span) * Math.max(0.65, speedBias);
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

  /** Terrain-matched footstep foley (earth, stone, water, jade, cosmic void) */
  public playFootstep(surface: FootstepSurface = 'earth'): void {
    if (!this.ctx || !this.dryBus || !this.reverbSendGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (surface === 'jade' || surface === 'void') {
      const profile = REALM_MUSIC_PROFILES[this.currentRealm];
      const f = profile.scale[4 + Math.floor(Math.random() * 4)];
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(surface === 'void' ? f * 1.5 : f, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.026, now);
      g.gain.exponentialRampToValueAtTime(0.0006, now + 0.32);
      osc.connect(g);
      g.connect(this.reverbSendGain);
      osc.start(now);
      osc.stop(now + 0.35);
      return;
    }

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      if (surface === 'water') {
        flt.type = 'bandpass';
        flt.frequency.value = 1100 + Math.random() * 500;
        flt.Q.value = 1.6;
        g.gain.setValueAtTime(0.085, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      } else if (surface === 'stone') {
        flt.type = 'bandpass';
        flt.frequency.value = 820 + Math.random() * 240;
        flt.Q.value = 2.6;
        g.gain.setValueAtTime(0.068, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      } else {
        flt.type = 'lowpass';
        flt.frequency.value = 480 + Math.random() * 140;
        g.gain.setValueAtTime(0.075, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      }
      src.connect(flt);
      flt.connect(g);
      g.connect(this.dryBus);
      if (surface === 'stone' || surface === 'water') g.connect(this.reverbSendGain);
      src.start(now, Math.random() * 1.2, 0.18);
    }
  }

  /** Soft airy silk-robe leap & cloud-step chime */
  public playJump(isCloudStep = false): void {
    if (!this.ctx || !this.dryBus || !this.reverbSendGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(360, now);
      flt.frequency.exponentialRampToValueAtTime(1180, now + 0.24);
      flt.Q.value = 1.5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.dryBus);
      g.connect(this.reverbSendGain);
      src.start(now, Math.random(), 0.3);
    }
    if (isCloudStep) {
      const scale = REALM_MUSIC_PROFILES[this.currentRealm].scale;
      this.triggerGuzhengNote(scale[5], now, 1.4, 0.52);
      this.triggerGuzhengNote(scale[7], now + 0.07, 1.5, 0.42);
    }
  }

  /** Sweeping silk-wind dash whoosh with subtle jade resonance */
  public playDash(): void {
    if (!this.ctx || !this.dryBus || !this.reverbSendGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1350, now);
      flt.frequency.exponentialRampToValueAtTime(320, now + 0.32);
      flt.Q.value = 1.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.dryBus);
      g.connect(this.reverbSendGain);
      src.start(now, Math.random(), 0.36);
    }
    const scale = REALM_MUSIC_PROFILES[this.currentRealm].scale;
    this.triggerGuzhengNote(scale[4], now, 0.9, 0.35);
  }

  /** Crystalline Journey-inspired Spirit Pulse (stronger bloom when charged via Hold-[F]) */
  public playSpiritPulse(strength = 0): void {
    if (!this.ctx || this.muted) return;
    const scale = REALM_MUSIC_PROFILES[this.currentRealm].scale;
    const idx = 3 + Math.floor(Math.random() * 5);
    const freq = scale[idx];
    const now = this.ctx.currentTime;
    const s = Math.max(0, Math.min(1, strength));
    this.triggerGuzhengNote(freq, now, 2.1 + s * 1.4, 0.72 + s * 0.22);
    this.triggerXiaoNote(freq * 1.0, now + 0.04, 1.6 + s * 1.8, 0.38 + s * 0.36, 0.96);
    this.triggerBronzeBell(freq * 0.5, now, 2.6 + s * 2.2, 0.32 + s * 0.42);
    if (s > 0.35) {
      this.triggerGuzhengNote(scale[Math.min(scale.length - 1, idx + 2)], now + 0.14, 2.6, 0.6);
      this.triggerBronzeBell(scale[0] * 1.0, now + 0.08, 4.2, 0.48 * s);
    }
  }

  /** Ascending pentatonic chime streak when awakening floating Spirit Lantern ribbons */
  public playChimeChain(streak: number): void {
    if (!this.ctx || this.muted) return;
    const scale = REALM_MUSIC_PROFILES[this.currentRealm].scale;
    const idx = Math.min(scale.length - 1, 2 + (streak % (scale.length - 2)));
    const freq = scale[idx];
    const now = this.ctx.currentTime;
    this.triggerGuzhengNote(freq, now, 2.2, 0.74);
    this.triggerBronzeBell(freq * 1.0, now, 3.0, 0.46);
    if (streak >= 2) {
      this.triggerXiaoNote(scale[Math.min(scale.length - 1, idx + 1)], now + 0.08, 1.9, 0.42, 0.99);
    }
  }

  /** Ascending pentatonic guzheng cascade + resonant bronze temple bell on relic awakening */
  public playRelicAwaken(): void {
    if (!this.ctx || this.muted) return;
    const scale = REALM_MUSIC_PROFILES[this.currentRealm].scale;
    const now = this.ctx.currentTime;
    [scale[2], scale[4], scale[5], scale[7], scale[9]].forEach((freq, i) => {
      this.triggerGuzhengNote(freq, now + i * 0.085, 2.6 + i * 0.15, 0.78 - i * 0.05);
    });
    this.triggerBronzeBell(scale[2] * 0.5, now, 4.8, 0.72);
  }

  /** Ethereal soaring flute & jade bell call for Mythic Creature sightings */
  public playMythicCall(): void {
    if (!this.ctx || this.muted) return;
    const scale = REALM_MUSIC_PROFILES[this.currentRealm].scale;
    const now = this.ctx.currentTime;
    this.triggerXiaoNote(scale[5], now, 2.4, 0.75, 0.94);
    this.triggerXiaoNote(scale[8], now + 0.25, 2.8, 0.65, 1.03);
    this.triggerBronzeBell(scale[9], now + 0.12, 4.2, 0.52);
  }

  /** Grand realm ascension cadence: deep temple gong, lush guzheng flourish & soaring flute */
  public playRealmAscension(realmIndex: number): void {
    this.setRealm(realmIndex);
    if (!this.ctx || this.muted) return;
    const profile = REALM_MUSIC_PROFILES[Math.max(0, Math.min(REALM_MUSIC_PROFILES.length - 1, realmIndex))];
    const now = this.ctx.currentTime;
    this.triggerBronzeBell(profile.rootHz, now, 5.5, 0.85);
    [2, 3, 5, 6, 8, 9].forEach((idx, i) => {
      this.triggerGuzhengNote(profile.scale[idx], now + i * 0.11, 3.0, 0.7);
    });
    this.triggerXiaoNote(profile.scale[7], now + 0.35, 3.4, 0.72, 0.95);
  }

  /** Shimmering spatial fold portal warp chime (Realm 5: Void-Refining Star Sea) */
  public playSpatialFold(): void {
    if (!this.ctx || this.muted) return;
    const scale = REALM_MUSIC_PROFILES[this.currentRealm].scale;
    const now = this.ctx.currentTime;
    this.triggerXiaoNote(scale[4], now, 1.6, 0.68, 0.82);
    this.triggerGuzhengNote(scale[7], now + 0.05, 2.2, 0.74);
    this.triggerGuzhengNote(scale[9], now + 0.11, 2.5, 0.72);
    this.triggerBronzeBell(scale[8], now, 3.2, 0.55);
  }

  /** Warm roaring thermal plume lift (Realm 6: Body-Integration Ember Wastes) */
  public playThermalLaunch(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(190, now);
      bp.frequency.exponentialRampToValueAtTime(820, now + 0.55);
      bp.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.dryBus ?? this.ctx.destination);
      src.start(now, 0, 0.7);
    }
    const scale = REALM_MUSIC_PROFILES[this.currentRealm].scale;
    this.triggerBronzeBell(scale[1], now, 2.4, 0.45);
  }

  /** Electric resonance chord when absorbing heavenly lightning at a Tribulation Spire (Realm 7) */
  public playTribulationChord(): void {
    if (!this.ctx || this.muted) return;
    const scale = REALM_MUSIC_PROFILES[this.currentRealm].scale;
    const now = this.ctx.currentTime;
    this.triggerBronzeBell(scale[0], now, 4.4, 0.85);
    this.triggerBronzeBell(scale[4], now + 0.04, 3.8, 0.68);
    this.triggerGuzhengNote(scale[8], now + 0.02, 2.6, 0.82);
    this.triggerXiaoNote(scale[9], now + 0.08, 2.5, 0.72, 1.06);
  }

  public dispose(): void {
    try {
      this.padOscA?.stop();
      this.padOscB?.stop();
      this.padOscC?.stop();
      this.padLfo?.stop();
      for (const s of this.spatialSources) {
        s.osc?.stop();
      }
      this.spatialSources = [];
      this.reverbBus?.disconnect();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.initialized = false;
  }
}
