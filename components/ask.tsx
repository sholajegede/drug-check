'use client';

import { useEffect, useRef, useState } from 'react';
import { ask, audioUrl } from '@/lib/client/api';
import { Recorder } from '@/lib/client/recorder';
import { LANGUAGES, type Language } from '@/lib/languages';
import type { AskResult } from '@/lib/types';

const SOURCES = {
  pack: 'From the pack',
  nafdac: 'From the NAFDAC document for this drug',
  both: 'From the pack and the NAFDAC document',
} as const;

const NAMES = Object.fromEntries(LANGUAGES.map((l) => [l.code, l.label])) as Record<string, string>;

type Phase = 'idle' | 'starting' | 'listening' | 'thinking';

const LABELS: Record<Phase, string> = {
  idle: 'Tap to ask a question',
  starting: 'Starting the microphone…',
  listening: 'Listening… tap when you finish',
  thinking: 'Finding the answer…',
};

export function Ask({ token, language }: { token: string; language: Language }) {
  const recorder = useRef<Recorder | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const phase = useRef<Phase>('idle');
  const [state, setState] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Array<AskResult & { id: number }>>([]);

  useEffect(
    () => () => {
      recorder.current?.close();
      player.current?.pause();
    },
    [],
  );

  function move(next: Phase) {
    phase.current = next;
    setState(next);
  }

  async function begin() {
    move('starting');
    setError(null);
    player.current?.pause();
    recorder.current ??= new Recorder();
    try {
      await recorder.current.start(() => void finish());
    } catch {
      move('idle');
      setError('Allow the microphone to ask a question.');
      return;
    }
    move('listening');
  }

  async function finish() {
    if (phase.current !== 'listening') return;
    const recording = recorder.current?.stop();
    if (!recording) {
      move('idle');
      setError('I did not hear anything. Tap and ask again.');
      return;
    }
    move('thinking');
    try {
      const result = await ask(token, recording.wav, language);
      setAnswers((list) => [{ ...result, id: Date.now() }, ...list]);
      play(result);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      move('idle');
    }
  }

  function tap() {
    if (phase.current === 'idle') void begin();
    else if (phase.current === 'listening') void finish();
  }

  function play(result: AskResult) {
    player.current?.pause();
    player.current = new Audio(audioUrl(result.answer));
    void player.current.play().catch(() => {});
  }

  return (
    <section className="ask" aria-label="Ask about this pack">
      <button
        type="button"
        className="hold"
        data-state={state}
        disabled={state === 'starting' || state === 'thinking'}
        onClick={tap}
      >
        <span className="hold-ring" aria-hidden="true" />
        {LABELS[state]}
      </button>
      <p className="small center">
        Ask in English, Pidgin, Yorùbá, Hausa or Igbo. It stops listening when you stop talking.
        Answers come only from this pack and the NAFDAC documents for it.
      </p>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <ul className="answers">
        {answers.map((a) => (
          <li key={a.id} className={a.answerable ? undefined : 'unanswered'}>
            <p className="q">
              <span className="tag">{NAMES[a.questionLanguage] ?? a.questionLanguage}</span>
              <span lang={a.questionLanguage}>{a.question}</span>
            </p>
            {a.questionLanguage !== 'en' && <p className="small">“{a.questionEnglish}”</p>}
            <p className="a" lang={a.answer.language}>
              {a.answer.text}
            </p>
            {a.answer.language !== 'en' && <p className="small">{a.answerEnglish}</p>}
            {a.source && <p className="source">{SOURCES[a.source]}</p>}
            <button type="button" className="link" onClick={() => play(a)}>
              ▶ Play again
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
