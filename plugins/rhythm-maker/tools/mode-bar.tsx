import { useId } from 'react';
import type { ReactNode } from 'react';
import { Dropdown, ToolChoices } from '@rbs/plugin-api';
import { SMALLEST_LENGTHS } from '../tap-rhythm';
import type { Words } from './ruler-row';

/** What a click or a drag on a piece does: split it, join it with the next, move its end, or make it a rest. In `tap`, a click picks the ruler to tap into. */
export type Mode = 'split' | 'join' | 'resize' | 'rest' | 'tap';

/** How the rulers show: as rows, or as rings of a circle. */
export type View = 'rows' | 'circle';

const MODES: readonly Mode[] = ['split', 'join', 'resize', 'rest', 'tap'];
const VIEWS: readonly View[] = ['rows', 'circle'];
// The number box takes 2 to 128 parts.
const FEWEST_PARTS = 2;
const MOST_PARTS = 128;

type ModeBarProps = {
  words: Words;
  mode: Mode;
  parts: number;
  smallestLength: number;
  view: View;
  onMode: (mode: Mode) => void;
  onParts: (parts: number) => void;
  onSmallestLength: (smallestLength: number) => void;
  onView: (view: View) => void;
};

function readParts(text: string): number | undefined {
  const parts = Number(text);
  if (text === '' || !Number.isInteger(parts)) return undefined;
  return Math.min(MOST_PARTS, Math.max(FEWEST_PARTS, parts));
}

function isMode(value: string): value is Mode {
  return MODES.some((mode) => mode === value);
}

// The number counts when the box is left or Enter is pressed, so typing 12 doesn't stop at 1.
function PartsBox({ words, parts, onParts }: Pick<ModeBarProps, 'words' | 'parts' | 'onParts'>) {
  const partsId = useId();
  const takeTyped = (box: HTMLInputElement) => {
    const typed = readParts(box.value) ?? parts;
    box.value = String(typed);
    onParts(typed);
  };
  return (
    <span className="rhythm-maker-parts">
      <label htmlFor={partsId}>{words('parts')}</label>
      <input
        id={partsId}
        type="number"
        min={FEWEST_PARTS}
        max={MOST_PARTS}
        defaultValue={parts}
        onBlur={(event) => {
          takeTyped(event.currentTarget);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') takeTyped(event.currentTarget);
        }}
      />
    </span>
  );
}

/** The smallest length a drag or a tap can make. */
function SmallestLengthBox(
  props: Pick<ModeBarProps, 'words' | 'smallestLength' | 'onSmallestLength'>,
) {
  const { words, smallestLength, onSmallestLength } = props;
  return (
    <span className="rhythm-maker-parts">
      <span aria-hidden="true">{words('smallest')}</span>
      <Dropdown
        label={words('smallest')}
        options={SMALLEST_LENGTHS.map((bottom) => ({
          value: String(bottom),
          label: `1/${String(bottom)}`,
        }))}
        value={String(smallestLength)}
        onChange={(value) => {
          onSmallestLength(Number(value));
        }}
      />
    </span>
  );
}

/** Picks what a click on a piece does, how many parts Split makes, the smallest length, and whether the rulers show as rows or a circle. */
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
      {(props.mode === 'resize' || props.mode === 'tap') && <SmallestLengthBox {...props} />}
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
