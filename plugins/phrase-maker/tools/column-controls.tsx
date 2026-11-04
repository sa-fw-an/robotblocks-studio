import { fractionToText, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import {
  NOTE_LENGTHS,
  canSetTupletCount,
  changeLength,
  countDroppedNotes,
  findTuplet,
  setTupletCount,
} from '../column-edits';
import { canSplit, splitColumn } from '../grid';
import type { Grid } from '../grid';
import { fillWords } from './fill-words';

// Split into parts and a tuplet's count offer 2 to 10 notes.
const FEWEST_PARTS = 2;
const MOST_PARTS = 10;
const PART_COUNTS = Array.from(
  { length: MOST_PARTS - FEWEST_PARTS + 1 },
  (_unused, step) => FEWEST_PARTS + step,
);
// A dotted note is half as long again as its plain note, so the plain note is 2/3 of it.
const PLAIN_OF_DOTTED = makeFraction(2, 3);
const DOTTED_TOP = 3;

type PickOption = { value: string; label: string; isOff: boolean };

type PickAndDoProps = {
  label: string;
  button: string;
  options: PickOption[];
  start: string;
  // Words shown beside the button for the picked option, like what it takes away.
  noteFor?: (picked: string) => string;
  onDo: (picked: string) => void;
};

// A list to pick from and a button that does it: a picked option changes nothing until the button is pressed.
function PickAndDo(props: PickAndDoProps): ReactNode {
  const [picked, setPicked] = useState(props.start);
  const noteId = useId();
  const isOff = props.options.find((option) => option.value === picked)?.isOff ?? true;
  const note = props.noteFor?.(picked) ?? '';
  return (
    <span className="phrase-maker-pick">
      <select
        aria-label={props.label}
        value={picked}
        onChange={(event) => {
          setPicked(event.currentTarget.value);
        }}
      >
        {props.options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.isOff}>
            {option.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={isOff}
        aria-describedby={note === '' ? undefined : noteId}
        onClick={() => {
          props.onDo(picked);
        }}
      >
        {props.button}
      </button>
      <span id={noteId} role="status">
        {note}
      </span>
    </span>
  );
}

type ColumnControlsProps = {
  grid: Grid;
  index: number;
  words: (key: string) => string;
  onChange: (grid: Grid) => void;
};

function SplitIntoParts({ grid, index, words, onChange }: ColumnControlsProps): ReactNode {
  const options = PART_COUNTS.map((parts) => ({
    value: String(parts),
    label: String(parts),
    isOff: !canSplit(grid, index, parts),
  }));
  return (
    <PickAndDo
      label={words('splitParts')}
      button={words('splitInto')}
      options={options}
      start={String(FEWEST_PARTS)}
      onDo={(picked) => {
        onChange(splitColumn(grid, index, Number(picked)));
      }}
    />
  );
}

function lengthLabel(value: Fraction, words: (key: string) => string): string {
  if (value.top !== DOTTED_TOP) return fractionToText(value);
  const plain = fractionToText(multiplyFractions(value, PLAIN_OF_DOTTED));
  return fillWords(words('dotted'), { value: plain });
}

function ChangeLength({ grid, index, words, onChange }: ColumnControlsProps): ReactNode {
  const now = grid.columns[index]?.value;
  const isNow = (value: Fraction) => value.top === now?.top && value.bottom === now.bottom;
  const options = NOTE_LENGTHS.map((value, place) => ({
    value: String(place),
    label: lengthLabel(value, words),
    isOff: isNow(value),
  }));
  const start = Math.max(0, NOTE_LENGTHS.findIndex(isNow));
  return (
    <PickAndDo
      label={words('newLength')}
      button={words('changeLength')}
      options={options}
      start={String(start)}
      onDo={(picked) => {
        const value = NOTE_LENGTHS[Number(picked)];
        if (value !== undefined) onChange(changeLength(grid, index, value));
      }}
    />
  );
}

function TupletCount(props: ColumnControlsProps & { count: number }): ReactNode {
  const { grid, index, words, count } = props;
  const options = PART_COUNTS.map((parts) => ({
    value: String(parts),
    label: String(parts),
    isOff: parts === count || !canSetTupletCount(grid, index, parts),
  }));
  const noteFor = (picked: string) => {
    const dropped = countDroppedNotes(grid, index, Number(picked));
    return dropped === 0 ? '' : fillWords(words('tupletDrops'), { count: dropped });
  };
  return (
    <>
      <PickAndDo
        label={words('tupletNotes')}
        button={words('setTupletCount')}
        options={options}
        start={String(count)}
        noteFor={noteFor}
        onDo={(picked) => {
          props.onChange(setTupletCount(grid, index, Number(picked)));
        }}
      />
      <span className="phrase-maker-reason">{words('tupletLength')}</span>
    </>
  );
}

/** The picked note's lists: split it into 2 to 10 parts, and change its length, or its tuplet's count when it is in one. */
export function ColumnControls(props: ColumnControlsProps): ReactNode {
  const tuplet = findTuplet(props.grid, props.index);
  return (
    <>
      <SplitIntoParts {...props} />
      {tuplet === undefined ? (
        <ChangeLength {...props} />
      ) : (
        <TupletCount {...props} count={tuplet.count} />
      )}
    </>
  );
}
