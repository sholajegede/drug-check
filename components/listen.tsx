'use client';

import { useEffect, useRef, useState } from 'react';
import { audioUrl, speak } from '@/lib/client/api';
import { LANGUAGES, type Language } from '@/lib/languages';
import type { SpokenText } from '@/lib/types';

interface Props {
  token: string;
  language: Language;
  onLanguage: (language: Language) => void;
}

export function Listen({ token, language, onLanguage }: Props) {
  const cache = useRef(new Map<Language, SpokenText>());
  const audio = useRef<HTMLAudioElement | null>(null);
  const firstLanguage = useRef(language);
  const [spoken, setSpoken] = useState<SpokenText | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'playing'>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => audio.current?.pause(), []);

  // Translate and voice the result as soon as it arrives, so the text shows at once and the
  // play button starts the audio without a wait. Phones block audio that starts by itself.
  useEffect(() => {
    let cancelled = false;
    const first = firstLanguage.current;
    speak(token, first)
      .then((text) => {
        cache.current.set(first, text);
        if (!cancelled) setSpoken(text);
      })
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setState('idle'));
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function play(next: Language) {
    audio.current?.pause();
    setError(null);
    onLanguage(next);
    let text = cache.current.get(next);
    if (!text) {
      setState('loading');
      setSpoken(null);
      try {
        text = await speak(token, next);
        cache.current.set(next, text);
      } catch (e) {
        setState('idle');
        setError((e as Error).message);
        return;
      }
    }
    setSpoken(text);
    const player = new Audio(audioUrl(text));
    audio.current = player;
    player.onended = () => setState('idle');
    player.onerror = () => setState('idle');
    setState('playing');
    await player.play().catch(() => setState('idle'));
  }

  function toggle() {
    if (state === 'playing') {
      audio.current?.pause();
      setState('idle');
    } else if (state === 'idle') {
      void play(language);
    }
  }

  return (
    <section className="listen" aria-label="Hear this pack">
      <div className="chips" role="radiogroup" aria-label="Language">
        {LANGUAGES.map((l) => (
          <button
            key={l.code}
            type="button"
            role="radio"
            aria-checked={language === l.code}
            className="chip"
            disabled={state === 'loading'}
            onClick={() => void play(l.code)}
          >
            {l.label}
          </button>
        ))}
      </div>

      <div className="player">
        <button
          type="button"
          className="play"
          onClick={toggle}
          disabled={state === 'loading'}
          aria-label={state === 'playing' ? 'Pause' : 'Play'}
        >
          {state === 'loading' ? <span className="spinner" /> : state === 'playing' ? '❚❚' : '▶'}
        </button>
        <p className="player-label">
          {state === 'loading'
            ? 'Translating…'
            : state === 'playing'
              ? 'Playing'
              : 'Hear what this pack says'}
        </p>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {spoken && (
        <div className="said">
          <p lang={spoken.language}>{spoken.text}</p>
          {spoken.language !== 'en' && <p className="small">Machine translation. Check with your pharmacist.</p>}
        </div>
      )}
    </section>
  );
}
