import { useId } from 'react';
import type { ReactNode } from 'react';

/** What a click on a piece does: split it, join it with the next, make it a rest, or tap a rhythm into it. */
export type Mode = 'split' | 'join' | 'rest' | 'tap';

const MODES: readonly Mode[] = ['split', 'join', 'rest', 'tap'];
// v3's number box takes 2 to 128 parts.
const FEWEST_PARTS = 2;
const MOST_PARTS = 128;

type ModeBarProps = {
  words: (key: string) => string;
  mode: Mode;
  parts: number;
  onMode: (mode: Mode) => void;
  onParts: (parts: number) => void;
};

function readParts(text: string): number | undefined {
  const parts = Number(text);
  if (!Number.isInteger(parts)) return undefined;
  return Math.min(MOST_PARTS, Math.max(FEWEST_PARTS, parts));
}

/** Picks what a click on a piece does, and how many parts Split makes (v3's buttons and number box). */
export function ModeBar(props: ModeBarProps): ReactNode {
  const { words } = props;
  const groupName = useId();
  const partsId = useId();
  return (
    <div className="rhythm-maker-modes">
      <div className="rhythm-maker-choice" role="radiogroup" aria-label={words('mode')}>
        {MODES.map((mode) => (
          <label key={mode}>
            <input
              type="radio"
              name={groupName}
              checked={props.mode === mode}
              onChange={() => {
                props.onMode(mode);
              }}
            />
            {words(mode)}
          </label>
        ))}
      </div>
      {props.mode === 'split' && (
        <span className="rhythm-maker-parts">
          <label htmlFor={partsId}>{words('parts')}</label>
          <input
            id={partsId}
            type="number"
            min={FEWEST_PARTS}
            max={MOST_PARTS}
            value={props.parts}
            onChange={(event) => {
              const parts = readParts(event.target.value);
              if (parts !== undefined) props.onParts(parts);
            }}
          />
        </span>
      )}
    </div>
  );
}
