import { useCallback, useEffect, useRef, useState } from 'react';
import { emitIslandPulse } from '../components/ui/DynamicIsland';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode } from '../types/kui';
import { sfx } from '../utils/sfx';

export type VoiceErrorKind = 'none' | 'network' | 'denied' | 'unsupported' | 'no-speech';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

interface SpeechRecognitionErrorLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const LOCALE_MAP: Record<LangCode, string> = {
  zh: 'zh-CN',
  en: 'en-US',
  ja: 'ja-JP',
  fr: 'fr-FR',
};

const SILENCE_COMMIT_MS = 1400; // Auto-stop after 1.4s of silence once speech is heard
const IDLE_NO_SPEECH_MS = 6500;
const MAX_RECORD_MS = 15000;

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function pickRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const m of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(m)) return m;
    } catch {
      // ignore
    }
  }
  return '';
}

/**
 * Dual-Mode Mobile & Desktop Voice Capture Hook:
 * 1. When /api/stt is ready (SiliconFlow SenseVoice / Groq Whisper): records directly via MediaRecorder
 *    + live microphone RMS amplitude (drives Energy Orb waves in real time + true 1.4s silence VAD).
 *    Works on 100% of phones (iOS Safari, Android Chrome, WeChat, Quark, UC, Edge).
 * 2. Fallback when /api/stt is not configured: uses native browser SpeechRecognition cleanly
 *    without stealing iOS AVAudioSession during capture.
 */
export function useVoiceAssistant(
  lang: LangCode,
  onFinalTranscript: (text: string) => void
) {
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [serverSttReady, setServerSttReady] = useState(false);

  const micLevelRef = useRef(0);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef(0);
  const silenceTimerRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const maxTimerRef = useRef<number | null>(null);
  const latestTextRef = useRef('');
  const submittedRef = useRef(false);
  const chunksRef = useRef<Blob[]>([]);
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  // Probe /api/stt availability once on mount
  useEffect(() => {
    fetch('/api/stt')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ready) setServerSttReady(true);
      })
      .catch(() => {});
  }, []);

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (maxTimerRef.current) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
  }, []);

  const cleanupMedia = useCallback(() => {
    if (meterRafRef.current) {
      window.cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = 0;
    }
    micLevelRef.current = 0;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => {
        try {
          tr.stop();
        } catch {
          // ignore
        }
      });
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close().catch(() => {});
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
  }, []);

  const stopMediaRecording = useCallback(() => {
    clearTimers();
    const mr = mediaRecRef.current;
    if (mr && mr.state !== 'inactive') {
      try {
        mr.stop();
      } catch {
        cleanupMedia();
        setListening(false);
      }
    } else {
      cleanupMedia();
      setListening(false);
    }
  }, [clearTimers, cleanupMedia]);

  const stopSpeechRecognition = useCallback(() => {
    clearTimers();
    const pending = latestTextRef.current.trim();
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
    if (pending && !submittedRef.current) {
      submittedRef.current = true;
      latestTextRef.current = '';
      onFinalRef.current(pending);
    }
  }, [clearTimers]);

  const startMediaRecording = useCallback(async () => {
    const t = TRANSLATIONS[lang].voice;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      emitIslandPulse(t.micUnsupported, 'VOICE');
      return;
    }

    sfx.stopSpeaking();
    clearTimers();
    cleanupMedia();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const mime = pickRecorderMime();
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      mediaRecRef.current = recorder;
      chunksRef.current = [];

      let heardSpeech = false;
      let silenceStart = 0;

      // Live RMS volume monitoring for Energy Orb fluid reactivity + 1.4s auto-silence stop
      try {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AC) {
          const ctx = new AC();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          src.connect(analyser);
          const data = new Uint8Array(analyser.fftSize);

          const poll = (now: number) => {
            meterRafRef.current = window.requestAnimationFrame(poll);
            analyser.getByteTimeDomainData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) {
              const v = (data[i] - 128) / 128;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / data.length);
            const norm = Math.min(1, rms * 6.5);
            micLevelRef.current = micLevelRef.current * 0.65 + norm * 0.35;

            if (rms > 0.022) {
              heardSpeech = true;
              silenceStart = 0;
            } else if (heardSpeech) {
              if (!silenceStart) silenceStart = now;
              else if (now - silenceStart >= SILENCE_COMMIT_MS) {
                stopMediaRecording();
              }
            }
          };
          meterRafRef.current = window.requestAnimationFrame(poll);
        }
      } catch {
        // Proceed with recording even if analyser isn't available
      }

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        clearTimers();
        cleanupMedia();
        setListening(false);
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || mime || 'audio/webm',
        });
        chunksRef.current = [];
        if (blob.size < 450) return;

        setTranscribing(true);
        try {
          const resp = await fetch(`/api/stt?lang=${encodeURIComponent(lang)}`, {
            method: 'POST',
            headers: { 'Content-Type': blob.type || 'audio/webm' },
            body: blob,
          });
          if (resp.ok) {
            const data = await resp.json();
            const text = String(data?.text || '').trim();
            if (text) {
              onFinalRef.current(text);
            }
          }
        } catch {
          // ignore network errors silently
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start(250);
      setListening(true);
      emitIslandPulse(t.micListening, 'VOICE');

      maxTimerRef.current = window.setTimeout(() => {
        stopMediaRecording();
      }, MAX_RECORD_MS);
    } catch {
      cleanupMedia();
      setListening(false);
      emitIslandPulse(t.micDenied, 'VOICE');
    }
  }, [lang, clearTimers, cleanupMedia, stopMediaRecording]);

  const startBrowserRecognition = useCallback(() => {
    const t = TRANSLATIONS[lang].voice;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      emitIslandPulse(t.micUnsupported, 'VOICE');
      return;
    }

    // Do NOT play audio or unlockAudio() right before rec.start() — playing audio steals iOS Safari's mic AVAudioSession!
    sfx.stopSpeaking();
    clearTimers();

    try {
      recRef.current?.abort();
    } catch {
      // ignore
    }

    latestTextRef.current = '';
    submittedRef.current = false;

    const rec = new Ctor();
    rec.lang = LOCALE_MAP[lang] || 'zh-CN';
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      setListening(true);
      emitIslandPulse(t.micListening, 'VOICE');
      idleTimerRef.current = window.setTimeout(() => {
        if (!latestTextRef.current.trim()) {
          stopSpeechRecognition();
        }
      }, IDLE_NO_SPEECH_MS);
    };

    rec.onresult = (e) => {
      if (idleTimerRef.current) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }

      let combined = '';
      let hasFinal = false;
      for (let i = 0; i < e.results.length; i++) {
        combined += e.results[i][0]?.transcript || '';
        if (e.results[i].isFinal) hasFinal = true;
      }
      const clean = combined.trim();
      latestTextRef.current = clean;
      micLevelRef.current = 0.85;

      if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
      if (hasFinal && clean && !submittedRef.current) {
        stopSpeechRecognition();
      } else if (clean) {
        silenceTimerRef.current = window.setTimeout(() => {
          stopSpeechRecognition();
        }, SILENCE_COMMIT_MS);
      }
    };

    rec.onerror = (e) => {
      clearTimers();
      setListening(false);
      micLevelRef.current = 0;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        emitIslandPulse(t.micDenied, 'VOICE');
      } else if (e.error === 'network') {
        emitIslandPulse(
          lang === 'zh' ? '浏览器语音服务不可达' : 'Browser STT unreachable',
          'VOICE'
        );
      }
    };

    rec.onend = () => {
      clearTimers();
      setListening(false);
      micLevelRef.current = 0;
      const pending = latestTextRef.current.trim();
      if (pending && !submittedRef.current) {
        submittedRef.current = true;
        latestTextRef.current = '';
        onFinalRef.current(pending);
      }
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
      emitIslandPulse(t.micUnsupported, 'VOICE');
    }
  }, [lang, clearTimers, stopSpeechRecognition]);

  const toggleListening = useCallback(() => {
    if (listening) {
      // Unlock HTMLAudioElement synchronously inside the manual stop tap!
      sfx.unlockAudio();
      if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
        stopMediaRecording();
      } else {
        stopSpeechRecognition();
      }
      return;
    }

    if (serverSttReady) {
      // With MediaRecorder + /api/stt, unlock audio right on start tap (works cleanly alongside getUserMedia)
      sfx.unlockAudio();
      startMediaRecording();
    } else {
      startBrowserRecognition();
    }
  }, [
    listening,
    serverSttReady,
    startMediaRecording,
    startBrowserRecognition,
    stopMediaRecording,
    stopSpeechRecognition,
  ]);

  useEffect(() => {
    return () => {
      clearTimers();
      cleanupMedia();
      try {
        recRef.current?.abort();
      } catch {
        // ignore
      }
    };
  }, [clearTimers, cleanupMedia]);

  return {
    listening,
    transcribing,
    serverSttReady,
    micLevelRef,
    toggleListening,
  };
}
