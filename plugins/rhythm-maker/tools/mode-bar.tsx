import { useId } from 'react';
import type { ReactNode } from 'react';
import { ToolChoices } from '@rbs/plugin-api';
import type { Words } from './ruler-row';

/** What a click on a piece does: split it, join it with the next, make it a rest, or tap a rhythm into it. */
export type Mode = 'split' | 'join' | 'rest' | 'tap';

/** How the rulers show: as rows, or as rings of a circle. */
export type View = 'rows' | 'circle';

const MODES: readonly Mode[] = ['split', 'join', 'rest', 'tap'];
const VIEWS: readonly View[] = ['rows', 'circle'];
// The number box takes 2 to 128 parts.
const FEWEST_PARTS = 2;
const MOST_PARTS = 128;

type ModeBarProps = {
  words: Words;
  mode: Mode;
  parts: number;
  view: View;
  onMode: (mode: Mode) => void;
  onParts: (parts: number) => void;
  onView: (view: View) => void;
};

function readParts(text: string): number | undefined {
  const parts = Number(text);
  if (!Number.isInteger(parts)) return undefined;
  return Math.min(MOST_PARTS, Math.max(FEWEST_PARTS, parts));
}

function isMode(value: string): value is Mode {
  return MODES.some((mode) => mode === value);
}

function PartsBox({ words, parts, onParts }: Pick<ModeBarProps, 'words' | 'parts' | 'onParts'>) {
  const partsId = useId();
  return (
    <span className="rhythm-maker-parts">
      <label htmlFor={partsId}>{words('parts')}</label>
      <input
        id={partsId}
        type="number"
        min={FEWEST_PARTS}
        max={MOST_PARTS}
        value={parts}
        onChange={(event) => {
          const read = readParts(event.target.value);
          if (read !== undefined) onParts(read);
        }}
      />
    </span>
  );
}

/** Picks what a click on a piece does, how many parts Split makes, and whether the rulers show as rows or a circle. */
export function ModeBar(props: ModeBarProps): ReactNode {
  const { words } = props;
  return (
    <div className="rhythm-maker-controls">
      <ToolChoices
        label={words('mode')}
        choices={MODES.map((mode) => ({ value: mode, label: words(mode) }))}
        chosen={props.mode}
        onChoose={(value) => {
          if (isMode(value)) props.onMode(value);
        }}
      />
      {props.mode === 'split' && <PartsBox {...props} />}
      <span className="rhythm-maker-view">
        <ToolChoices
          label={words('view')}
          choices={VIEWS.map((view) => ({ value: view, label: words(`${view}View`) }))}
          chosen={props.view}
          onChoose={(value) => {
            props.onView(value === 'circle' ? 'circle' : 'rows');
          }}
        />
      </span>
    </div>
  );
}
