import type { ReactNode } from 'react';
import { addRow } from '../grid';
import type { Grid, GridRow } from '../grid';
import type { Selection } from './grid-columns';

// The rows v3's "add a row" wheel adds: sol 4, 392 Hz and its default drum, the kick drum.
const NEW_PITCH: GridRow = { kind: 'pitch', pitch: { name: 'sol', octave: 4 } };
const NEW_HERTZ: GridRow = { kind: 'hertz', hertz: 392 };
const NEW_DRUM: GridRow = { kind: 'drum', drum: 'kick' };
// And its graphics and pen rows: forward 100 and set color 0.
const NEW_DRAWING: GridRow = { kind: 'drawing', command: 'forward', values: { steps: 100 } };
const NEW_PEN: GridRow = { kind: 'drawing', command: 'set-color', values: { color: 0 } };

type AddRowBarProps = {
  grid: Grid;
  words: (key: string) => string;
  hasDrums: boolean;
  hasTurtle: boolean;
  // The new row is also written into the tool block's mouth, as an edit step with this label.
  onChange: (grid: Grid, label: string, selection: Selection) => void;
};

type AddButton = { key: string; row: GridRow };

/** The buttons that add a row from inside the tool, like v3's "add a row" wheel. The new row is picked, so it can be changed straight away. */
export function AddRowBar(props: AddRowBarProps): ReactNode {
  const { words } = props;
  const buttons: AddButton[] = [
    { key: 'addPitch', row: NEW_PITCH },
    { key: 'addHertz', row: NEW_HERTZ },
  ];
  if (props.hasDrums) buttons.push({ key: 'addDrum', row: NEW_DRUM });
  if (props.hasTurtle) {
    buttons.push({ key: 'addDrawing', row: NEW_DRAWING }, { key: 'addPen', row: NEW_PEN });
  }
  return (
    <div className="rbs-tool-row" role="group" aria-label={words('addRow')}>
      <span className="phrase-maker-bar-title">{words('addRow')}</span>
      {buttons.map((button) => (
        <button
          key={button.key}
          type="button"
          onClick={() => {
            const added = addRow(props.grid, button.row);
            props.onChange(added.grid, 'addRow', { kind: 'row', index: added.rowIndex });
          }}
        >
          {words(button.key)}
        </button>
      ))}
    </div>
  );
}
