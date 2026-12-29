import { useCallback, useEffect, useRef, useState } from 'react';
import { emitIslandPulse } from '../components/ui/DynamicIsland';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode } from '../types/kui';
import { sfx } from '../utils/sfx';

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

const SILENCE_COMMIT_MS = 1400; // Auto-submit after 1.4s of silence
const IDLE_NO_SPEECH_MS = 6500; // Auto-stop if user says nothing

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function useVoiceAssistant(
  lang: LangCode,
  onFinalTranscript: (text: string) => void,
  onInterimTranscript?: (text: string) => void
) {
  const [supported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const latestTextRef = useRef('');
  const submittedRef = useRef(false);
  const onFinalRef = useRef(onFinalTranscript);
  const onInterimRef = useRef(onInterimTranscript);
  onFinalRef.current = onFinalTranscript;
  onInterimRef.current = onInterimTranscript;

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const commitAndStop = useCallback(() => {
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
      onInterimRef.current?.('');
      onFinalRef.current(pending);
    } else {
      onInterimRef.current?.('');
    }
  }, [clearTimers]);

  const stopListening = useCallback(() => {
    // Manual tap to stop: immediately trigger AI reply if anything was spoken
    commitAndStop();
  }, [commitAndStop]);

  const startListening = useCallback(() => {
    const t = TRANSLATIONS[lang].voice;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      emitIslandPulse(t.micUnsupported, 'VOICE');
      return;
    }

    // Instant barge-in: stop KUI speaking when user taps the orb
    sfx.stopSpeaking();
    sfx.tick(840, 0.032);
    clearTimers();

    try {
      recRef.current?.abort();
    } catch {
      // ignore
    }

    latestTextRef.current = '';
    submittedRef.current = false;
    onInterimRef.current?.('');

    const rec = new Ctor();
    rec.lang = LOCALE_MAP[lang] || 'zh-CN';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      setListening(true);
      emitIslandPulse(t.micListening, 'VOICE');
      idleTimerRef.current = window.setTimeout(() => {
        if (!latestTextRef.current.trim()) {
          commitAndStop();
        }
      }, IDLE_NO_SPEECH_MS);
    };

    rec.onresult = (e) => {
      if (idleTimerRef.current) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }

      let combined = '';
      for (let i = 0; i < e.results.length; i++) {
        combined += e.results[i][0]?.transcript || '';
      }
      const clean = combined.trim();
      latestTextRef.current = clean;
      onInterimRef.current?.(clean);

      // Reset silence timer on every spoken update — 1.4s after user stops talking, auto-trigger AI!
      if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
      if (clean) {
        silenceTimerRef.current = window.setTimeout(() => {
          commitAndStop();
        }, SILENCE_COMMIT_MS);
      }
    };

    rec.onerror = (e) => {
      clearTimers();
      setListening(false);
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        emitIslandPulse(t.micDenied, 'VOICE');
      }
    };

    rec.onend = () => {
      clearTimers();
      setListening(false);
      const pending = latestTextRef.current.trim();
      if (pending && !submittedRef.current) {
        submittedRef.current = true;
        latestTextRef.current = '';
        onInterimRef.current?.('');
        onFinalRef.current(pending);
      }
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }, [lang, clearTimers, commitAndStop]);

  const toggleListening = useCallback(() => {
    if (listening) stopListening();
    else startListening();
  }, [listening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      clearTimers();
      try {
        recRef.current?.abort();
      } catch {
        // ignore
      }
    };
  }, [clearTimers]);

  return {
    supported,
    listening,
    startListening,
    stopListening,
    toggleListening,
  };
}
