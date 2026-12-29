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
  const latestTextRef = useRef('');
  const submittedRef = useRef(false);
  const onFinalRef = useRef(onFinalTranscript);
  const onInterimRef = useRef(onInterimTranscript);
  onFinalRef.current = onFinalTranscript;
  onInterimRef.current = onInterimTranscript;

  const stopListening = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  }, []);

  const startListening = useCallback(() => {
    const t = TRANSLATIONS[lang].voice;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      emitIslandPulse(t.micUnsupported, 'VOICE');
      return;
    }

    // Barge-in: immediately stop KUI speaking when user taps mic
    sfx.stopSpeaking();
    sfx.tick(820, 0.032);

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
    };

    rec.onresult = (e) => {
      let combined = '';
      let hasFinal = false;
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        combined += res[0]?.transcript || '';
        if (res.isFinal) hasFinal = true;
      }
      const clean = combined.trim();
      latestTextRef.current = clean;
      onInterimRef.current?.(clean);

      if (hasFinal && clean && !submittedRef.current) {
        submittedRef.current = true;
        setListening(false);
        onFinalRef.current(clean);
      }
    };

    rec.onerror = (e) => {
      setListening(false);
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        emitIslandPulse(t.micDenied, 'VOICE');
      }
    };

    rec.onend = () => {
      setListening(false);
      const pending = latestTextRef.current.trim();
      if (pending && !submittedRef.current) {
        submittedRef.current = true;
        onFinalRef.current(pending);
      }
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }, [lang]);

  const toggleListening = useCallback(() => {
    if (listening) stopListening();
    else startListening();
  }, [listening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.abort();
      } catch {
        // ignore
      }
    };
  }, []);

  return {
    supported,
    listening,
    startListening,
    stopListening,
    toggleListening,
  };
}
