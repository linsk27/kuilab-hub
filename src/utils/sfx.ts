/**
 * Ultra-subtle Web Audio API micro-SFX & ambient Lo-Fi vinyl synthesizer.
 * Zero external audio files, zero 404s, opt-in by default (never creates AudioContext until user toggles ON).
 */

const LANG_VOICE_CLIPS: Record<string, string> = {
  zh: '/audio/hello-zh.mp3?v=3',
  en: '/audio/hello-en.mp3?v=3',
  ja: '/audio/hello-ja.mp3?v=3',
  fr: '/audio/hello-fr.mp3?v=3',
};

const LANG_GREETINGS: Record<string, { text: string; locale: string; prefix: string }> = {
  zh: { text: '你好呀', locale: 'zh-CN', prefix: 'zh' },
  en: { text: 'Hello', locale: 'en-US', prefix: 'en' },
  ja: { text: 'こんにちは', locale: 'ja-JP', prefix: 'ja' },
  fr: { text: 'Bonjour', locale: 'fr-FR', prefix: 'fr' },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = false;
  private vinylTimer: number | null = null;
  private vinylPlaying = false;
  private vinylStep = 0;
  private voiceCache = new Map<string, HTMLAudioElement>();
  private activeVoice: HTMLAudioElement | null = null;
  private ttsAbort: AbortController | null = null;
  private activeObjectUrl: string | null = null;
  private onSpeakState: ((speaking: boolean) => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      for (const [lang, src] of Object.entries(LANG_VOICE_CLIPS)) {
        const audio = new Audio(src);
        audio.preload = 'auto';
        this.voiceCache.set(lang, audio);
      }
    }
  }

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

  public setEnabled(on: boolean) {
    this.enabled = on;
    if (on) {
      this.confirmOn();
    } else {
      this.stopVinyl();
    }
  }

  /** Crisp ascending harmonic chime when user enables sound */
  public confirmOn() {
    if (!this.enabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.042);
        gain.gain.setValueAtTime(0.0001, now + i * 0.042);
        gain.gain.linearRampToValueAtTime(0.05, now + i * 0.042 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.042 + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.042);
        osc.stop(now + i * 0.042 + 0.15);
      });
    } catch {
      // Ignore unavailable audio hardware
    }
  }

  /** Minimal crisp UI click for tabs, toggles, and globe switcher */
  public tick(freq = 640, duration = 0.032) {
    if (!this.enabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.62, now + duration);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch {
      // Ignore unavailable audio hardware
    }
  }

  /** Creamy tactile mechanical switch "thock" for PersistentMiniKeyboard */
  public keyThock(pitchJitter = 0) {
    if (!this.enabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const base = 185 + pitchJitter * 24;

      // Low resonant keycap body thock
      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(base, now);
      body.frequency.exponentialRampToValueAtTime(72, now + 0.038);
      bodyGain.gain.setValueAtTime(0.095, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
      body.connect(bodyGain);
      bodyGain.connect(ctx.destination);
      body.start(now);
      body.stop(now + 0.046);

      // Subtle crisp switch top-click transient
      const click = ctx.createOscillator();
      const clickGain = ctx.createGain();
      click.type = 'sine';
      click.frequency.setValueAtTime(1450 + pitchJitter * 140, now);
      click.frequency.exponentialRampToValueAtTime(420, now + 0.012);
      clickGain.gain.setValueAtTime(0.03, now);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);
      click.connect(clickGain);
      clickGain.connect(ctx.destination);
      click.start(now);
      click.stop(now + 0.018);
    } catch {
      // Ignore unavailable audio hardware
    }
  }

  /** Airy harmonic shimmer when morphing the 3D point cloud */
  public morphChime() {
    if (!this.enabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [392, 523.25, 659.25].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.036);
        gain.gain.setValueAtTime(0.042, now + idx * 0.036);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.036 + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.036);
        osc.stop(now + idx * 0.036 + 0.18);
      });
    } catch {
      // Ignore unavailable audio hardware
    }
  }

  /** Musical pop for 2048 slide / merge */
  public tileMerge(gained: number) {
    if (!this.enabled) return;
    const freq =
      gained > 0
        ? Math.min(880, 320 + Math.log2(Math.max(2, gained)) * 58)
        : 240;
    this.tick(freq, gained > 0 ? 0.055 : 0.024);
  }

  /** Crisp retro-minimal bounce ping for Neural Pong */
  public pongHit(isWall = false) {
    if (!this.enabled) return;
    this.tick(isWall ? 340 : 540, isWall ? 0.025 : 0.042);
  }

  /** Stop any currently playing voice greeting or AI spoken reply immediately (barge-in friendly) */
  public stopSpeaking() {
    if (this.ttsAbort) {
      this.ttsAbort.abort();
      this.ttsAbort = null;
    }
    if (this.activeVoice) {
      try {
        this.activeVoice.pause();
        this.activeVoice.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeVoice = null;
    }
    if (this.activeObjectUrl) {
      URL.revokeObjectURL(this.activeObjectUrl);
      this.activeObjectUrl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (this.onSpeakState) {
      const cb = this.onSpeakState;
      this.onSpeakState = null;
      cb(false);
    }
  }

  /** Speak any AI reply naturally via /api/tts (expressive anime mascot voice + dynamic mood prosody) */
  public async speakText(
    rawText: string,
    lang: string,
    mood: string = 'cheerful',
    onStateChange?: (speaking: boolean) => void
  ) {
    if (typeof window === 'undefined') return;
    const text = String(rawText || '').trim();
    if (!text) return;

    this.stopSpeaking();
    this.onSpeakState = onStateChange || null;
    const controller = new AbortController();
    this.ttsAbort = controller;

    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang, mood }),
        signal: controller.signal,
      });

      if (!resp.ok) throw new Error(`TTS HTTP ${resp.status}`);
      const blob = await resp.blob();
      if (controller.signal.aborted) return;

      const url = URL.createObjectURL(blob);
      this.activeObjectUrl = url;
      const audio = new Audio(url);
      audio.volume = 0.96;
      this.activeVoice = audio;

      const finish = () => {
        if (this.activeVoice === audio) this.activeVoice = null;
        if (this.activeObjectUrl === url) {
          URL.revokeObjectURL(url);
          this.activeObjectUrl = null;
        }
        if (this.onSpeakState) {
          const cb = this.onSpeakState;
          this.onSpeakState = null;
          cb(false);
        }
      };

      audio.onended = finish;
      audio.onerror = finish;
      onStateChange?.(true);
      await audio.play();
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      this.speakFallbackTts(lang, text);
    }
  }

  /** Cute female neural MP3 greeting ("你好呀" / "Hello" / "こんにちは" / "Bonjour") via native HTML5 Audio */
  public speakGreeting(lang: string) {
    if (typeof window === 'undefined') return;
    const key = LANG_VOICE_CLIPS[lang] ? lang : 'en';

    try {
      this.stopSpeaking();

      let audio = this.voiceCache.get(key);
      if (!audio && typeof Audio !== 'undefined') {
        audio = new Audio(LANG_VOICE_CLIPS[key]);
        audio.preload = 'auto';
        this.voiceCache.set(key, audio);
      }

      if (audio) {
        audio.currentTime = 0;
        audio.volume = 0.95;
        this.activeVoice = audio;
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            this.speakFallbackTts(key);
          });
        }
        return;
      }
    } catch {
      // fall through to browser speech synthesis fallback
    }

    this.speakFallbackTts(key);
  }

  private speakFallbackTts(lang: string, overrideText?: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (this.onSpeakState) {
        const cb = this.onSpeakState;
        this.onSpeakState = null;
        cb(false);
      }
      return;
    }
    const entry = LANG_GREETINGS[lang] || LANG_GREETINGS.en;
    try {
      const synth = window.speechSynthesis;
      const utter = new SpeechSynthesisUtterance(overrideText || entry.text);
      utter.lang = entry.locale;
      utter.rate = 1.0;
      utter.pitch = 1.05;
      utter.volume = 0.95;
      utter.onstart = () => this.onSpeakState?.(true);
      utter.onend = () => {
        if (this.onSpeakState) {
          const cb = this.onSpeakState;
          this.onSpeakState = null;
          cb(false);
        }
      };
      utter.onerror = utter.onend;
      synth.speak(utter);
    } catch {
      if (this.onSpeakState) {
        const cb = this.onSpeakState;
        this.onSpeakState = null;
        cb(false);
      }
    }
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
