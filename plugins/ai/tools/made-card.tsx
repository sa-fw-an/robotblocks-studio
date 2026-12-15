import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

type MadeCardProps = {
  // The made thing as text, like a program or a tune in ABC notation.
  text: string;
  textLabel: string;
  putWords: string;
  showWords: string;
  // Words that say why it can't be put in the project, if it can't.
  problem?: string;
  onPut: () => void;
};

/** What the AI made, under its message: a button that puts it in the project, and one that shows it as text. */
export function MadeCard(props: MadeCardProps): ReactNode {
  const [isShown, setIsShown] = useState(false);
  const shownText = useRef<HTMLPreElement>(null);
  // The text opens below the buttons, so the chat scrolls just enough to show it.
  useEffect(() => {
    if (isShown) shownText.current?.scrollIntoView({ block: 'nearest' });
  }, [isShown]);
  return (
    <div className="ai-made">
      {props.problem !== undefined && <p className="ai-problem">{props.problem}</p>}
      <div className="rbs-tool-row">
        {props.problem === undefined && (
          <button type="button" className="rbs-tool-main" onClick={props.onPut}>
            {props.putWords}
          </button>
        )}
        <button
          type="button"
          className="ai-quiet"
          aria-expanded={isShown}
          onClick={() => {
            setIsShown(!isShown);
          }}
        >
          {props.showWords}
        </button>
      </div>
      {isShown && (
        <pre
          ref={shownText}
          className="ai-made-text"
          aria-label={props.textLabel}
          tabIndex={0}
          dir="ltr"
        >
          {props.text}
        </pre>
      )}
    </div>
  );
}
