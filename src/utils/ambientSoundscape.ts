/**
 * Pure Web Audio API Procedural Focus Soundscape Synthesizer (0 external audio files).
 * Modes:
 *  - `rain`  : Soft stereo-modulated pink-noise night rain + gentle resonant water droplets
 *  - `lofi`  : Warm Rhodes-like jazz chords (Cmaj9 → Am9 → Fmaj7 → G6) + subtle vinyl warmth
 *  - `focus` : Deep brown-noise cabin bed + warm harmonic fifth drone + soft pentatonic pulse
 */

export type SoundscapePreset = 'off' | 'rain' | 'lofi' | 'focus';

interface Listener {
  (state: { preset: SoundscapePreset; volume: number }): void;
}

const LOFI_CHORDS: number[][] = [
  [261.63, 329.63, 392.0, 493.88, 587.33], // Cmaj9
  [220.0, 261.63, 329.63, 392.0, 493.88],  // Am9
  [174.61, 220.0, 261.63, 329.63, 392.0],  // Fmaj7(9)
  [196.0, 246.94, 293.66, 329.63, 440.0],  // G6(9)
];

const FOCUS_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];

class AmbientSoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private preset: SoundscapePreset = 'off';
  private volume = 0.55;
  private activeNodes: AudioNode[] = [];
  private activeSources: AudioScheduledSourceNode[] = [];
  private timers: number[] = [];
  private listeners = new Set<Listener>();
  private chordStep = 0;

  public getState() {
    return { preset: this.preset, volume: this.volume };
  }

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    const snap = this.getState();
    this.listeners.forEach((fn) => fn(snap));
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private clearActiveGraph() {
    for (const id of this.timers) {
      window.clearInterval(id);
      window.clearTimeout(id);
    }
    this.timers = [];

    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // ignore
      }
      try {
        src.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeSources = [];

    for (const node of this.activeNodes) {
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeNodes = [];
  }

  private createNoiseBuffer(ctx: AudioContext, kind: 'pink' | 'brown' | 'vinyl'): AudioBuffer {
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      if (kind === 'pink') {
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let b3 = 0;
        let b4 = 0;
        let b5 = 0;
        let b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.048;
          b6 = white * 0.115926;
        }
      } else if (kind === 'brown') {
        let last = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.02 * white) / 1.02;
          data[i] = last * 0.38;
        }
      } else {
        // Ultra-delicate vinyl micro-warmth with sparse soft crackles
        for (let i = 0; i < length; i++) {
          const r = Math.random();
          data[i] = r > 0.9994 ? (Math.random() - 0.5) * 0.18 : (Math.random() - 0.5) * 0.005;
        }
      }
    }
    return buffer;
  }

  private startRain(ctx: AudioContext, dest: GainNode) {
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 'pink');
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 180;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1350;
    lp.Q.value = 0.7;

    // Gentle breeze LFO breathing the rain filter frequency
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.11;
    lfoGain.gain.value = 340;
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.42;

    src.connect(hp);
    hp.connect(lp);
    lp.connect(rainGain);
    rainGain.connect(dest);

    src.start();
    lfo.start();
    this.activeSources.push(src, lfo);
    this.activeNodes.push(hp, lp, lfoGain, rainGain);

    // Occasional soft resonant roof droplets
    const scheduleDrop = () => {
      if (this.preset !== 'rain' || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const baseFreq = 580 + Math.random() * 680;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.38, now + 0.075);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.018 + Math.random() * 0.016, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.12);

      const nextId = window.setTimeout(scheduleDrop, 650 + Math.random() * 1900);
      this.timers.push(nextId);
    };
    const firstId = window.setTimeout(scheduleDrop, 500);
    this.timers.push(firstId);
  }

  private startLofi(ctx: AudioContext, dest: GainNode) {
    // 1. Subtle warm vinyl floor
    const vinyl = ctx.createBufferSource();
    vinyl.buffer = this.createNoiseBuffer(ctx, 'vinyl');
    vinyl.loop = true;
    const vFilter = ctx.createBiquadFilter();
    vFilter.type = 'bandpass';
    vFilter.frequency.value = 1800;
    vFilter.Q.value = 0.7;
    const vGain = ctx.createGain();
    vGain.gain.value = 0.24;
    vinyl.connect(vFilter);
    vFilter.connect(vGain);
    vGain.connect(dest);
    vinyl.start();
    this.activeSources.push(vinyl);
    this.activeNodes.push(vFilter, vGain);

    // 2. Shared warm Rhodes low-pass bus
    const busFilter = ctx.createBiquadFilter();
    busFilter.type = 'lowpass';
    busFilter.frequency.value = 1150;
    busFilter.Q.value = 0.6;
    const busGain = ctx.createGain();
    busGain.gain.value = 0.34;
    busFilter.connect(busGain);
    busGain.connect(dest);
    this.activeNodes.push(busFilter, busGain);

    const playChord = () => {
      if (this.preset !== 'lofi' || !this.ctx) return;
      const now = this.ctx.currentTime;
      const chord = LOFI_CHORDS[this.chordStep % LOFI_CHORDS.length];
      this.chordStep += 1;

      chord.forEach((freq, idx) => {
        if (!this.ctx) return;
        const start = now + idx * 0.045;
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const g = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(freq * 2, start);
        overtone.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 4, start);

        const otGain = this.ctx.createGain();
        otGain.gain.value = 0.14;

        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.095 / Math.sqrt(chord.length), start + 0.22);
        g.gain.exponentialRampToValueAtTime(0.025 / Math.sqrt(chord.length), start + 2.4);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 4.4);

        osc.connect(g);
        overtone.connect(otGain);
        otGain.connect(g);
        g.connect(busFilter);

        osc.start(start);
        overtone.start(start);
        osc.stop(start + 4.5);
        overtone.stop(start + 4.5);
      });
    };

    playChord();
    const id = window.setInterval(playChord, 4200);
    this.timers.push(id);
  }

  private startFocus(ctx: AudioContext, dest: GainNode) {
    // 1. Cozy brown-noise cabin hum
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 'brown');
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const nGain = ctx.createGain();
    nGain.gain.value = 0.45;
    src.connect(lp);
    lp.connect(nGain);
    nGain.connect(dest);
    src.start();
    this.activeSources.push(src);
    this.activeNodes.push(lp, nGain);

    // 2. Soft breathing C3 + G3 harmonic fifth pad
    [130.81, 196.0].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.value = i === 0 ? 0.048 : 0.028;

      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.frequency.value = 0.07 + i * 0.03;
      lfoG.gain.value = 0.014;
      lfo.connect(lfoG);
      lfoG.connect(g.gain);

      osc.connect(g);
      g.connect(dest);
      osc.start();
      lfo.start();
      this.activeSources.push(osc, lfo);
      this.activeNodes.push(g, lfoG);
    });

    // 3. Delicate spaced pentatonic meditation chimes
    let idx = 0;
    const pulse = () => {
      if (this.preset !== 'focus' || !this.ctx) return;
      const now = this.ctx.currentTime;
      const freq = FOCUS_NOTES[(idx * 2 + Math.floor(Math.random() * 2)) % FOCUS_NOTES.length];
      idx += 1;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.03, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 2.2);
    };
    const id = window.setInterval(pulse, 2600);
    this.timers.push(id);
  }

  public setPreset(next: SoundscapePreset) {
    if (next === this.preset) {
      if (next !== 'off') this.stop();
      return;
    }
    if (next === 'off') {
      this.stop();
      return;
    }

    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;

    this.clearActiveGraph();
    this.preset = next;

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(0.0001, now);
    this.masterGain.gain.linearRampToValueAtTime(Math.max(0.02, this.volume * 0.65), now + 0.38);

    if (next === 'rain') this.startRain(ctx, this.masterGain);
    else if (next === 'lofi') this.startLofi(ctx, this.masterGain);
    else if (next === 'focus') this.startFocus(ctx, this.masterGain);

    this.emit();
  }

  public setVolume(v: number) {
    this.volume = Math.max(0.05, Math.min(1, v));
    if (this.ctx && this.masterGain && this.preset !== 'off') {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.volume * 0.65, now, 0.06);
    }
    this.emit();
  }

  public stop() {
    if (this.preset === 'off') return;
    this.preset = 'off';
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      window.setTimeout(() => {
        if (this.preset === 'off') this.clearActiveGraph();
      }, 240);
    } else {
      this.clearActiveGraph();
    }
    this.emit();
  }
}

export const ambientSoundscape = new AmbientSoundscapeEngine();
