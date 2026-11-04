import { fractionToText } from '@rbs/plugin-api';
import type { ReactNode } from 'react';
import { duplicateColumn, findTuplet } from '../column-edits';
import {
  addColumnAfter,
  canSplit,
  changeRow,
  joinWithNext,
  removeColumn,
  removeRow,
  splitColumn,
} from '../grid';
import type { Grid } from '../grid';
import type { PitchServices, PitchWords } from '../pitches';
import { rowLabel } from '../export-grid';
import { fillWords } from './fill-words';
import { ColumnControls } from './column-controls';
import type { Selection } from './grid-columns';
import { RowEditor } from './row-editor';

type EditBarProps = {
  grid: Grid;
  selection: Selection;
  drums: readonly string[];
  music: PitchServices;
  words: (key: string) => string;
  pitchWords: PitchWords;
  onChange: (grid: Grid, selection: Selection) => void;
  // A row change is also written into the tool block's mouth, as an edit step with this label.
  onChangeRows: (grid: Grid, label: string, selection: Selection) => void;
};

type EditButton = { key: string; isOff: boolean; makeGrid: () => Grid };

function columnButtons(grid: Grid, index: number): EditButton[] {
  return [
    {
      key: 'splitTwo',
      isOff: !canSplit(grid, index, 2),
      makeGrid: () => splitColumn(grid, index, 2),
    },
    {
      key: 'splitThree',
      isOff: !canSplit(grid, index, 3),
      makeGrid: () => splitColumn(grid, index, 3),
    },
    {
      key: 'join',
      isOff: index >= grid.columns.length - 1,
      makeGrid: () => joinWithNext(grid, index),
    },
    { key: 'addColumn', isOff: false, makeGrid: () => addColumnAfter(grid, index) },
    {
      key: 'removeColumn',
      isOff: grid.columns.length <= 1,
      makeGrid: () => removeColumn(grid, index),
    },
    {
      // A note of a tuplet copies its whole tuplet, so every tuplet still fills its time.
      key: findTuplet(grid, index) === undefined ? 'duplicate' : 'duplicateTuplet',
      isOff: false,
      makeGrid: () => duplicateColumn(grid, index),
    },
  ];
}

function rowButtons(grid: Grid, index: number): EditButton[] {
  return [
    { key: 'removeRow', isOff: grid.rows.length <= 1, makeGrid: () => removeRow(grid, index) },
  ];
}

function heading(props: EditBarProps, kind: 'row' | 'column', index: number): string {
  const { grid, words } = props;
  const column = grid.columns[index];
  if (kind === 'column' && column !== undefined) {
    return fillWords(words('columnActions'), {
      number: index + 1,
      value: fractionToText(column.value),
    });
  }
  const row = grid.rows[index];
  return fillWords(words('rowActions'), {
    row: row === undefined ? '' : rowLabel(row, words, props.pitchWords),
  });
}

// The picked row's controls stay open while it changes, so several changes can follow each other.
function PickedRowEditor(props: EditBarProps & { index: number }): ReactNode {
  const { grid, index } = props;
  const row = grid.rows[index];
  if (row === undefined) return null;
  return (
    <RowEditor
      key={index}
      row={row}
      drums={props.drums}
      music={props.music}
      words={props.words}
      onChange={(changed) => {
        props.onChangeRows(changeRow(grid, index, changed), 'changeRow', props.selection);
      }}
    />
  );
}

/** The actions for the picked row or column: change a row, split, join, add, remove, duplicate, and change a note's length or its tuplet's count. */
export function EditBar(props: EditBarProps): ReactNode {
  const { selection } = props;
  if (selection === undefined) return null;
  const { kind, index } = selection;
  const buttons =
    kind === 'column' ? columnButtons(props.grid, index) : rowButtons(props.grid, index);
  const title = heading(props, kind, index);
  return (
    <div className="phrase-maker-bar rbs-tool-row rbs-tool-box" role="group" aria-label={title}>
      <span className="phrase-maker-bar-title">{title}</span>
      {kind === 'row' && <PickedRowEditor {...props} index={index} />}
      {buttons.map((button) => (
        <button
          key={button.key}
          type="button"
          disabled={button.isOff}
          onClick={() => {
            if (kind === 'row') props.onChangeRows(button.makeGrid(), button.key, undefined);
            else props.onChange(button.makeGrid(), undefined);
          }}
        >
          {props.words(button.key)}
        </button>
      ))}
      {kind === 'column' && (
        <ColumnControls
          key={index}
          grid={props.grid}
          index={index}
          words={props.words}
          onChange={(changed) => {
            props.onChange(changed, undefined);
          }}
        />
      )}
    </div>
  );
}
