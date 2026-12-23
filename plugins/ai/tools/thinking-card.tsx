import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import './thinking-card.css';

// What the card says as the wait grows. The app can't see what the server is doing, only how long it
// takes, so the words say no more than that. From 45 seconds a backup model may be answering instead.
const LATER_WORDS = [
  { afterMs: 10_000, key: 'status.stillWorking' },
  { afterMs: 45_000, key: 'status.slow' },
  { afterMs: 120_000, key: 'status.verySlow' },
];

type ThinkingCardProps = {
  find: (key: string) => string;
  // What it is doing, when the mode knows, in place of its first words.
  words?: string;
};

/** The AI's card while it works: three quiet dots and a line that changes in a long wait, so the chat never looks stuck. */
export function ThinkingCard({ find, words }: ThinkingCardProps): ReactNode {
  const [key, setKey] = useState<string>();
  useEffect(() => {
    const timers = LATER_WORDS.map((later) =>
      window.setTimeout(() => {
        setKey(later.key);
      }, later.afterMs),
    );
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, []);
  return (
    <li className="ai-message ai-thinking">
      <span className="ai-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span>{key === undefined ? (words ?? find('status.asking')) : find(key)}</span>
    </li>
  );
}
