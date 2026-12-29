/**
 * Ultra-subtle Web Audio API micro-SFX & ambient Lo-Fi vinyl synthesizer.
 * Zero external audio files, zero 404s, respects mute toggle, never blocks UI clicks.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = false;
  private vinylTimer: number | null = null;
  private vinylPlaying = false;
  private vinylStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public tick(freq = 640, duration = 0.032) {
    if (!this.enabled) return;
    window.setTimeout(() => {
      try {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.62, now + duration);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.01);
      } catch {
        // Ignore unavailable audio hardware
      }
    }, 0);
  }

  public morphChime() {
    if (!this.enabled) return;
    window.setTimeout(() => {
      try {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        [392, 523.25].forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, now + idx * 0.045);
          gain.gain.setValueAtTime(0.032, now + idx * 0.045);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + 0.14);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.045);
          osc.stop(now + idx * 0.045 + 0.16);
        });
      } catch {
        // Ignore unavailable audio hardware
      }
    }, 0);
  }

  public startVinyl(trackIndex: number) {
    this.stopVinyl();
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.vinylPlaying = true;
    this.vinylStep = 0;

    const progressions: number[][][] = [
      [[261.63, 329.63, 392.0, 493.88], [220.0, 261.63, 329.63, 392.0], [174.61, 220.0, 261.63, 329.63], [196.0, 246.94, 293.66, 349.23]],
      [[293.66, 349.23, 440.0, 523.25], [196.0, 246.94, 293.66, 349.23], [261.63, 329.63, 392.0, 493.88], [220.0, 261.63, 329.63, 440.0]],
      [[246.94, 293.66, 369.99, 440.0], [220.0, 277.18, 329.63, 415.3], [196.0, 246.94, 369.99, 440.0], [185.0, 220.0, 277.18, 329.63]],
      [[220.0, 261.63, 329.63, 392.0], [174.61, 220.0, 261.63, 349.23], [261.63, 329.63, 392.0, 440.0], [196.0, 246.94, 329.63, 392.0]],
    ];
    const chords = progressions[trackIndex % progressions.length];

    const playChord = () => {
      if (!this.vinylPlaying || !this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const notes = chords[this.vinylStep % chords.length];
        this.vinylStep += 1;

        notes.forEach((freq, i) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const filter = this.ctx.createBiquadFilter();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + i * 0.04);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(920, now);

          gain.gain.setValueAtTime(0.0001, now + i * 0.04);
          gain.gain.linearRampToValueAtTime(0.024, now + i * 0.04 + 0.08);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now + i * 0.04);
          osc.stop(now + 1.6);
        });
      } catch {
        // Ignore audio scheduling error
      }
    };

    playChord();
    this.vinylTimer = window.setInterval(playChord, 1650);
  }

  public stopVinyl() {
    this.vinylPlaying = false;
    if (this.vinylTimer !== null) {
      window.clearInterval(this.vinylTimer);
      this.vinylTimer = null;
    }
  }
}

export const sfx = new SoundEngine();
