/**
 * Ultra-subtle Web Audio API micro-SFX & Expressive Anime Mascot Audio Engine.
 * Uses a single gesture-unlocked HTMLAudioElement so async /api/tts MP3 playback
 * NEVER gets blocked by Chrome/Safari/iOS autoplay policies.
 */

const LANG_VOICE_CLIPS: Record<string, string> = {
  zh: '/audio/hello-zh.mp3?v=6',
  en: '/audio/hello-en.mp3?v=6',
  ja: '/audio/hello-ja.mp3?v=6',
  fr: '/audio/hello-fr.mp3?v=6',
};

const LANG_GREETINGS: Record<string, { text: string; locale: string; prefix: string }> = {
  zh: { text: '哼哼，终于来到吾之领域了吗？你好呀！', locale: 'zh-CN', prefix: 'zh' },
  en: { text: 'Heh, welcome, traveler from beyond the veil!', locale: 'en-US', prefix: 'en' },
  ja: { text: 'ふふっ、よくぞ参ったな、異界の旅人よ！', locale: 'ja-JP', prefix: 'ja' },
  fr: { text: "Héhé, te voilà enfin, voyageur d'un autre monde !", locale: 'fr-FR', prefix: 'fr' },
};

// Tiny 44-byte silent WAV data URI used synchronously inside user click to permanently unlock HTMLAudioElement
const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private vinylTimer: number | null = null;
  private vinylPlaying = false;
  private vinylStep = 0;

  // Single reusable audio element + dedicated gesture-unlocked Web Audio fallback player
  private sharedAudio: HTMLAudioElement | null = null;
  private playbackCtx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private unlocked = false;
  private unlocking = false;
  private ttsAbort: AbortController | null = null;
  private activeObjectUrl: string | null = null;
  private onSpeakState: ((speaking: boolean) => void) | null = null;
  private onStreamPhase: ((phase: 'idle' | 'synthesizing' | 'speaking') => void) | null = null;
  private speakSessionId = 0;
  private speakQueue: { promise: Promise<Blob | null>; text: string; lang: string }[] = [];
  private isDrainingQueue = false;
  private streamSealed = true;

  private getPlayer(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.sharedAudio) {
      this.sharedAudio = new Audio();
      this.sharedAudio.preload = 'auto';
    }
    return this.sharedAudio;
  }

  /**
   * Call SYNCHRONOUSLY inside any user click/tap handler before async /api/agent + /api/tts calls.
   * Unlocks BOTH HTMLAudioElement AND a dedicated Web Audio playback context so mobile Safari/Chrome
   * NEVER block async TTS playback 2-5 seconds later!
   */
  public unlockAudio() {
    if (typeof window === 'undefined') return;
    // 1. Unlock dedicated Web Audio playback context synchronously inside tap gesture
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        if (!this.playbackCtx || this.playbackCtx.state === 'closed') {
          this.playbackCtx = new AC();
        }
        if (this.playbackCtx.state === 'suspended') {
          this.playbackCtx.resume().catch(() => {});
        }
      }
    } catch {
      // ignore
    }

    // 2. Unlock HTMLAudioElement without letting stopSpeaking() cancel it mid-flight
    if (this.unlocked || this.unlocking) return;
    const player = this.getPlayer();
    if (!player) return;
    try {
      this.unlocking = true;
      player.muted = true;
      player.src = SILENT_WAV;
      const p = player.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          player.pause();
          player.currentTime = 0;
          player.muted = false;
          this.unlocked = true;
          this.unlocking = false;
        }).catch(() => {
          player.muted = false;
          this.unlocking = false;
        });
      } else {
        player.muted = false;
        this.unlocked = true;
        this.unlocking = false;
      }
    } catch {
      player.muted = false;
      this.unlocking = false;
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

  public syncEnabled(on: boolean) {
    this.enabled = on;
    if (!on) {
      this.stopVinyl();
    }
  }

  public setEnabled(on: boolean) {
    this.enabled = on;
    if (on) {
      this.unlockAudio();
      this.confirmOn();
    } else {
      this.stopVinyl();
    }
  }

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
      // ignore
    }
  }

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
      // ignore
    }
  }

  public keyThock(pitchJitter = 0) {
    if (!this.enabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const base = 185 + pitchJitter * 24;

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
      // ignore
    }
  }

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
      // ignore
    }
  }

  public tileMerge(gained: number) {
    if (!this.enabled) return;
    const freq =
      gained > 0 ? Math.min(880, 320 + Math.log2(Math.max(2, gained)) * 58) : 240;
    this.tick(freq, gained > 0 ? 0.055 : 0.024);
  }

  public pongHit(isWall = false) {
    if (!this.enabled) return;
    this.tick(isWall ? 340 : 540, isWall ? 0.025 : 0.042);
  }

  public stopSpeaking() {
    this.speakSessionId += 1;
    this.speakQueue = [];
    this.isDrainingQueue = false;
    this.streamSealed = true;
    if (this.ttsAbort) {
      this.ttsAbort.abort();
      this.ttsAbort = null;
    }
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // ignore
      }
      this.activeSource = null;
    }
    if (this.sharedAudio && !this.unlocking) {
      try {
        this.sharedAudio.onended = null;
        this.sharedAudio.onerror = null;
        this.sharedAudio.pause();
        this.sharedAudio.currentTime = 0;
      } catch {
        // ignore
      }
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
    if (this.onStreamPhase) {
      const cb = this.onStreamPhase;
      this.onStreamPhase = null;
      cb('idle');
    }
  }

  /** Begin a new sentence-streaming voice session — stays active continuously until endSpeakStream + last audio ends */
  public beginSpeakStream(onPhaseChange?: (phase: 'idle' | 'synthesizing' | 'speaking') => void) {
    this.stopSpeaking();
    this.streamSealed = false;
    this.onStreamPhase = onPhaseChange || null;
    this.onStreamPhase?.('synthesizing');
    return this.speakSessionId;
  }

  /** Seal the current sentence stream so it transitions to 'idle' once all queued audio finishes */
  public endSpeakStream(sessionId: number) {
    if (sessionId !== this.speakSessionId) return;
    this.streamSealed = true;
    if (!this.isDrainingQueue && this.speakQueue.length === 0) {
      const cb = this.onStreamPhase;
      this.onStreamPhase = null;
      cb?.('idle');
    }
  }

  /**
   * Prefetch /api/tts for a single sentence immediately in parallel while the LLM keeps streaming,
   * and play sentences back-to-back seamlessly without ever dropping back to 'idle' in between!
   */
  public enqueueSpeakSentence(
    sessionId: number,
    rawSentence: string,
    lang: string,
    mood: string = 'cheerful'
  ) {
    if (typeof window === 'undefined' || sessionId !== this.speakSessionId) return;
    const text = String(rawSentence || '').trim();
    if (!text) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 11_000);
    const promise = fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang, mood }),
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.blob() : null))
      .catch(() => null)
      .finally(() => window.clearTimeout(timer));

    this.speakQueue.push({ promise, text, lang });
    if (!this.isDrainingQueue) {
      this.drainSpeakQueue(sessionId);
    }
  }

  /** Play an MP3 Blob reliably: tries HTMLAudioElement first, seamlessly falls back to gesture-unlocked Web Audio */
  private async playBlobReliably(blob: Blob, onStart: () => void): Promise<boolean> {
    const player = this.getPlayer();

    // Try 1: HTMLAudioElement (fast streaming, zero decode overhead)
    if (player && !this.unlocking) {
      const url = URL.createObjectURL(blob);
      this.activeObjectUrl = url;
      const htmlOk = await new Promise<boolean>((resolve) => {
        let settled = false;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          if (this.activeObjectUrl === url) {
            URL.revokeObjectURL(url);
            this.activeObjectUrl = null;
          }
          resolve(ok);
        };
        player.muted = false;
        player.volume = 1.0;
        player.src = url;
        player.onended = () => finish(true);
        player.onerror = () => finish(false);
        const p = player.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            onStart();
          }).catch(() => {
            finish(false);
          });
        } else {
          onStart();
        }
      });
      if (htmlOk) return true;
    }

    // Try 2: Gesture-unlocked Web Audio API (100% immune to iOS Safari / Android Chrome HTMLAudio re-lock!)
    try {
      const ctx = this.playbackCtx;
      if (!ctx || ctx.state === 'closed') return false;
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      const arr = await blob.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(arr.slice(0));
      return await new Promise<boolean>((resolve) => {
        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        src.connect(ctx.destination);
        this.activeSource = src;
        src.onended = () => {
          if (this.activeSource === src) this.activeSource = null;
          resolve(true);
        };
        onStart();
        src.start(0);
      });
    } catch {
      return false;
    }
  }

  private async drainSpeakQueue(sessionId: number) {
    this.isDrainingQueue = true;
    let hasStartedSpeaking = false;

    while (this.speakQueue.length > 0 && sessionId === this.speakSessionId) {
      const item = this.speakQueue.shift();
      if (!item) break;
      if (!hasStartedSpeaking) {
        this.onStreamPhase?.('synthesizing');
      }
      const blob = await item.promise;
      if (sessionId !== this.speakSessionId) break;

      if (blob) {
        await this.playBlobReliably(blob, () => {
          if (sessionId !== this.speakSessionId) return;
          hasStartedSpeaking = true;
          this.onStreamPhase?.('speaking');
        });
      }
    }

    if (sessionId === this.speakSessionId) {
      this.isDrainingQueue = false;
      if (this.streamSealed) {
        const cb = this.onStreamPhase;
        this.onStreamPhase = null;
        cb?.('idle');
      }
    }
  }

  /** Speak any AI reply naturally via /api/tts using the gesture-unlocked sharedAudio player */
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
    const ttsTimer = window.setTimeout(() => controller.abort(), 11_000);

    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang, mood }),
        signal: controller.signal,
      });
      window.clearTimeout(ttsTimer);

      if (!resp.ok) throw new Error(`TTS HTTP ${resp.status}`);
      const blob = await resp.blob();
      if (controller.signal.aborted) return;

      const player = this.getPlayer();
      if (!player) throw new Error('Audio unavailable');

      const url = URL.createObjectURL(blob);
      this.activeObjectUrl = url;

      const finish = () => {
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

      player.muted = false;
      player.volume = 1.0;
      player.src = url;
      player.onended = finish;
      player.onerror = finish;
      onStateChange?.(true);
      await player.play();
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      this.speakFallbackTts(lang, text);
    }
  }

  /** Play pre-generated anime mascot greeting MP3 synchronously on globe language click */
  public speakGreeting(lang: string) {
    if (typeof window === 'undefined') return;
    const key = LANG_VOICE_CLIPS[lang] ? lang : 'en';
    const player = this.getPlayer();
    if (!player) {
      this.speakFallbackTts(key);
      return;
    }

    try {
      this.stopSpeaking();
      player.muted = false;
      player.volume = 1.0;
      player.src = LANG_VOICE_CLIPS[key];
      this.unlocked = true;
      const p = player.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          this.speakFallbackTts(key);
        });
      }
    } catch {
      this.speakFallbackTts(key);
    }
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
      utter.rate = 1.04;
      utter.pitch = 1.15;
      utter.volume = 1.0;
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
        // ignore
      }
    };

    playChord();
    this.vinylTimer = window.setInterval(playChord, 1650);
  }

  /**
   * Procedural Foley Micro-Audio (Zero audio assets, real-time Web Audio API synthesis).
   */
  public foleyHeadpat() {
    if (!this.enabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Warm celesta major-9th arpeggio bloom
      [523.25, 659.25, 783.99, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t0 = now + i * 0.048;
        osc.type = i === 3 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.036, t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.3);
      });
    } catch {
      // ignore
    }
  }

  public foleyWave() {
    if (!this.enabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [659.25, 880.0].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t0 = now + i * 0.075;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.03, t0 + 0.14);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.034, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.19);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.21);
      });
    } catch {
      // ignore
    }
  }

  public foleyTickle() {
    if (!this.enabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Playful marimba staccato hop
      [784, 987.77, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t0 = now + i * 0.038;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t0 + 0.065);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.038, t0 + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.095);
      });
    } catch {
      // ignore
    }
  }

  public foleyTwirl() {
    if (!this.enabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.24);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } catch {
      // ignore
    }
  }

  public foleyThemeRipple(toDark: boolean) {
    if (!this.enabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Soft filtered air-whoosh synced with circular View Transition wave
      const bufSize = Math.floor(ctx.sampleRate * 0.34);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(1.8, now);
      filter.frequency.setValueAtTime(toDark ? 1400 : 520, now);
      filter.frequency.exponentialRampToValueAtTime(toDark ? 340 : 1850, now + 0.32);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.035, now + 0.05);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.35);

      // Subtle resonant glass tone
      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(toDark ? 520 : 380, now);
      osc.frequency.exponentialRampToValueAtTime(toDark ? 310 : 660, now + 0.24);
      oGain.gain.setValueAtTime(0.0001, now);
      oGain.gain.linearRampToValueAtTime(0.024, now + 0.02);
      oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(oGain);
      oGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    } catch {
      // ignore
    }
  }

  public foleyLanyardClink(intensity = 0.7) {
    if (!this.enabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const amp = Math.max(0.01, Math.min(0.036, 0.028 * intensity));
      // Metallic titanium carabiner partials
      [1480, 2790, 4210].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(amp / (i + 1), now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09 + i * 0.02);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.14);
      });
    } catch {
      // ignore
    }
  }

  public foleyGravity(on: boolean) {
    if (!this.enabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(on ? 190 : 540, now);
      osc.frequency.exponentialRampToValueAtTime(on ? 620 : 160, now + 0.42);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.034, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.46);
    } catch {
      // ignore
    }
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
