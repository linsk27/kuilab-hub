import { useCallback, useRef, useState } from 'react';
import type {
  AgentAction,
  AgentPipelineStage,
  AgentPipelineStepId,
  ChatTurn,
  CoreState,
  GenerativeComponentType,
  LangCode,
  PageRoute,
  RouteGuide,
  VoiceMood,
} from '../types/kui';

export interface AskOptions {
  voiceMode?: boolean;
}

export interface TurnCompleteInfo {
  id: string;
  text: string;
  voiceMode: boolean;
  mood: VoiceMood;
  hasComponent: boolean;
}

const VALID_ROUTES: PageRoute[] = ['home', 'sites', 'projects', 'writing', 'lab', 'about'];
const VALID_MOODS: VoiceMood[] = ['cheerful', 'excited', 'cozy', 'playful', 'shy'];
const VALID_STEPS: AgentPipelineStepId[] = ['intent', 'retrieve', 'route', 'generate'];

function createInitialStages(): AgentPipelineStage[] {
  return [
    { step: 'intent', status: 'running' },
    { step: 'retrieve', status: 'pending' },
    { step: 'route', status: 'pending' },
    { step: 'generate', status: 'pending' },
  ];
}

export function useKuiAgent(
  onAction?: (action: AgentAction) => void,
  lang: LangCode = 'zh',
  onTurnComplete?: (info: TurnCompleteInfo) => void
) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [coreState, setCoreState] = useState<CoreState>('idle');
  const [pulseSignal, setPulseSignal] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const turnsRef = useRef<ChatTurn[]>([]);
  turnsRef.current = turns;

  const onTurnCompleteRef = useRef(onTurnComplete);
  onTurnCompleteRef.current = onTurnComplete;

  const triggerPulse = useCallback(() => {
    setPulseSignal((n) => n + 1);
  }, []);

  const resetChat = useCallback(() => {
    abortRef.current?.abort();
    setTurns([]);
    setCoreState('idle');
    setPulseSignal((n) => n + 1);
  }, []);

  const ask = useCallback(
    async (rawPrompt: string, options?: AskOptions) => {
      const prompt = rawPrompt.trim();
      if (!prompt) return;
      const voiceMode = Boolean(options?.voiceMode);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const id = `t-${Date.now()}`;
      const startMs = Date.now();
      const newTurn: ChatTurn = {
        id,
        prompt,
        stages: createInitialStages(),
        mood: 'cheerful',
        tokens: [],
        component: null,
        payload: null,
        isStreaming: true,
      };

      setTurns((prev) => [...prev, newTurn]);
      setCoreState('thinking');
      setPulseSignal((n) => n + 1);

      let collectedText = '';
      let detectedMood: VoiceMood = 'cheerful';
      let mountedComponent: GenerativeComponentType | null = null;

      const updateTurn = (updater: (t: ChatTurn) => ChatTurn) => {
        setTurns((prev) => prev.map((t) => (t.id === id ? updater(t) : t)));
      };

      try {
        const history = turnsRef.current
          .filter((t) => !t.isStreaming && t.tokens.length > 0)
          .slice(-8)
          .flatMap((t) => [
            { role: 'user', content: t.prompt },
            { role: 'assistant', content: t.tokens.join('').slice(0, 1400) },
          ]);

        const resp = await fetch('/api/agent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt, history, lang, voiceMode }),
          signal: controller.signal,
        });

        if (!resp.ok || !resp.body) {
          throw new Error(`HTTP ${resp.status}`);
        }

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let completedNotified = false;

        const notifyComplete = (serverMs?: number) => {
          if (completedNotified) return;
          completedNotified = true;
          const totalMs = typeof serverMs === 'number' && serverMs > 0 ? serverMs : Date.now() - startMs;
          updateTurn((t) => ({
            ...t,
            isStreaming: false,
            totalMs,
            stages: (t.stages || createInitialStages()).map((st) =>
              st.status === 'done' ? st : { ...st, status: 'done', ms: st.ms ?? totalMs }
            ),
          }));
          setCoreState('idle');
          if (collectedText.trim()) {
            onTurnCompleteRef.current?.({
              id,
              text: collectedText.trim(),
              voiceMode,
              mood: detectedMood,
              hasComponent: Boolean(mountedComponent),
            });
          }
        };

        const handleEvent = (eventName: string, rawData: string) => {
          let data: Record<string, unknown>;
          try {
            data = JSON.parse(rawData);
          } catch {
            return;
          }

          if (eventName === 'stage') {
            const step = String(data.step || '') as AgentPipelineStepId;
            if (VALID_STEPS.includes(step)) {
              const nextStatus =
                data.status === 'done'
                  ? 'done'
                  : data.status === 'running'
                    ? 'running'
                    : 'pending';
              updateTurn((t) => {
                const base = t.stages ? [...t.stages] : createInitialStages();
                return {
                  ...t,
                  stages: base.map((item) =>
                    item.step === step
                      ? {
                          ...item,
                          status: nextStatus,
                          detail:
                            typeof data.detail === 'string' ? data.detail : item.detail,
                          ms: typeof data.ms === 'number' ? data.ms : item.ms,
                          docCount:
                            typeof data.docCount === 'number'
                              ? data.docCount
                              : item.docCount,
                          sources: Array.isArray(data.sources)
                            ? data.sources.map((s) => String(s))
                            : item.sources,
                          model:
                            typeof data.model === 'string' ? data.model : item.model,
                        }
                      : item
                  ),
                };
              });
            }
          } else if (eventName === 'tool') {
            updateTurn((t) => ({
              ...t,
              toolName: String(data.name || ''),
              toolStatus: data.status === 'done' ? 'done' : 'running',
              toolMs: data.ms ? Number(data.ms) : t.toolMs,
            }));
          } else if (eventName === 'mood') {
            const m = String(data.mood || '');
            if (VALID_MOODS.includes(m as VoiceMood)) {
              detectedMood = m as VoiceMood;
              updateTurn((t) => ({ ...t, mood: detectedMood }));
            }
          } else if (eventName === 'token') {
            const delta = String(data.delta || '');
            if (delta) {
              collectedText += delta;
              setCoreState('streaming');
              updateTurn((t) => ({
                ...t,
                tokens: [...t.tokens, delta],
              }));
            }
          } else if (eventName === 'action') {
            if (data.type === 'set_theme' && (data.value === 'light' || data.value === 'dark')) {
              onAction?.({ type: 'set_theme', value: data.value });
            } else if (
              data.type === 'navigate' &&
              typeof data.value === 'string' &&
              VALID_ROUTES.includes(data.value as PageRoute)
            ) {
              onAction?.({
                type: 'navigate',
                value: data.value as PageRoute,
                delayMs: typeof data.delayMs === 'number' ? data.delayMs : 1100,
              });
            } else if (data.type === 'cycle_ambient') {
              onAction?.({ type: 'cycle_ambient' });
            }
          } else if (eventName === 'ui') {
            mountedComponent = (data.component as GenerativeComponentType) || null;
            setPulseSignal((n) => n + 1);
            updateTurn((t) => ({
              ...t,
              component: mountedComponent,
              payload: (data.payload as Record<string, unknown>) || null,
            }));
          } else if (eventName === 'guide') {
            const routeGuides = Array.isArray(data.routeGuides)
              ? (data.routeGuides as RouteGuide[])
              : [];
            const followUps = Array.isArray(data.followUps)
              ? (data.followUps as string[])
              : [];
            updateTurn((t) => ({
              ...t,
              routeGuides,
              followUps,
            }));
          } else if (eventName === 'done') {
            notifyComplete(typeof data.ms === 'number' ? data.ms : undefined);
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const packets = buffer.split('\n\n');
          buffer = packets.pop() || '';
          for (const packet of packets) {
            let eventName = 'message';
            const lines: string[] = [];
            for (const line of packet.split('\n')) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              else if (line.startsWith('data:')) lines.push(line.slice(5).trim());
            }
            if (lines.length > 0) handleEvent(eventName, lines.join('\n'));
          }
        }

        notifyComplete();
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        const netErr: Record<LangCode, string> = {
          zh: '连接中断，请重试。',
          en: 'Connection interrupted. Please try again.',
          ja: '接続が中断されました。もう一度お試しください。',
          fr: 'Connexion interrompue. Veuillez réessayer.',
        };
        updateTurn((t) => ({
          ...t,
          tokens: [netErr[lang] || netErr.zh],
          isStreaming: false,
        }));
        setCoreState('idle');
      }
    },
    [onAction, lang]
  );

  return {
    turns,
    coreState,
    pulseSignal,
    ask,
    resetChat,
    triggerPulse,
  };
}
