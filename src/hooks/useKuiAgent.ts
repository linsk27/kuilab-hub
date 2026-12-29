import { useCallback, useRef, useState } from 'react';
import type {
  AgentAction,
  ChatTurn,
  CoreState,
  GenerativeComponentType,
  LangCode,
  RouteGuide,
} from '../types/kui';

export function useKuiAgent(
  onAction?: (action: AgentAction) => void,
  lang: LangCode = 'zh'
) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [coreState, setCoreState] = useState<CoreState>('idle');
  const [pulseSignal, setPulseSignal] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const turnsRef = useRef<ChatTurn[]>([]);
  turnsRef.current = turns;

  const triggerPulse = useCallback(() => {
    setPulseSignal((n) => n + 1);
  }, []);

  const resetChat = useCallback(() => {
    abortRef.current?.abort();
    setTurns([]);
    setCoreState('idle');
    setPulseSignal((n) => n + 1);
  }, []);

  const ask = useCallback(async (rawPrompt: string) => {
    const prompt = rawPrompt.trim();
    if (!prompt) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const id = `t-${Date.now()}`;
    const newTurn: ChatTurn = {
      id,
      prompt,
      tokens: [],
      component: null,
      payload: null,
      isStreaming: true,
    };

    setTurns((prev) => [...prev, newTurn]);
    setCoreState('thinking');
    setPulseSignal((n) => n + 1);

    const updateTurn = (updater: (t: ChatTurn) => ChatTurn) => {
      setTurns((prev) => prev.map((t) => (t.id === id ? updater(t) : t)));
    };

    try {
      const history = turnsRef.current
        .filter((t) => !t.isStreaming && t.tokens.length > 0)
        .slice(-4)
        .flatMap((t) => [
          { role: 'user', content: t.prompt },
          { role: 'assistant', content: t.tokens.join('') },
        ]);

      const resp = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, history, lang }),
        signal: controller.signal,
      });

      if (!resp.ok || !resp.body) {
        throw new Error(`HTTP ${resp.status}`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const handleEvent = (eventName: string, rawData: string) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(rawData);
        } catch {
          return;
        }

        if (eventName === 'tool') {
          updateTurn((t) => ({
            ...t,
            toolName: String(data.name || ''),
            toolStatus: data.status === 'done' ? 'done' : 'running',
            toolMs: data.ms ? Number(data.ms) : t.toolMs,
          }));
        } else if (eventName === 'token') {
          const delta = String(data.delta || '');
          if (delta) {
            setCoreState('streaming');
            updateTurn((t) => ({
              ...t,
              tokens: [...t.tokens, delta],
            }));
          }
        } else if (eventName === 'action') {
          if (data.type === 'set_theme' && (data.value === 'light' || data.value === 'dark')) {
            onAction?.({ type: 'set_theme', value: data.value });
          }
        } else if (eventName === 'ui') {
          setPulseSignal((n) => n + 1);
          updateTurn((t) => ({
            ...t,
            component: (data.component as GenerativeComponentType) || null,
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
          updateTurn((t) => ({ ...t, isStreaming: false }));
          setCoreState('idle');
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

      updateTurn((t) => (t.isStreaming ? { ...t, isStreaming: false } : t));
      setCoreState('idle');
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
  }, [onAction, lang]);

  return {
    turns,
    coreState,
    pulseSignal,
    ask,
    resetChat,
    triggerPulse,
  };
}
