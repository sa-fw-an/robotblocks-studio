import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import './thinking-card.css';

// A thinking model can take most of a minute, so after this long the card says it is still working.
const LONG_WAIT_MS = 10_000;

/** What the card says while the AI works: a short line, and a longer one for a long wait. */
export type ThinkingWords = { now: string; stillWorking: string };

/** The AI's card while it works: three bouncing dots and a line, so the chat never looks stuck. */
export function ThinkingCard(props: { words: ThinkingWords }): ReactNode {
  const [isLongWait, setIsLongWait] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsLongWait(true);
    }, LONG_WAIT_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <li className="ai-message ai-thinking">
      <span className="ai-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span>{isLongWait ? props.words.stillWorking : props.words.now}</span>
    </li>
  );
}
