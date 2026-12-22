import { useRef } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { fractionToNumber } from '@rbs/plugin-api';
import { changeLength, findTuplet, nearestLength } from '../column-edits';
import type { Grid } from '../grid';
import { WHOLE_NOTE_WIDTH_PX } from './grid-columns';

type NoteEndProps = {
  grid: Grid;
  column: number;
  stretch: number;
  // The grid while the drag goes on, or undefined once it ends.
  showDraft: (grid: Grid | undefined) => void;
  onDone: (grid: Grid) => void;
};

type EndDrag = { x: number; grid: Grid; wholeNotes: number; changed: Grid | undefined };

/** The end of a note, to drag: it makes the note longer or shorter, to the nearest note value. A tuplet's note has none, since its tuplet's count sets its length. */
export function NoteEnd(props: NoteEndProps): ReactNode {
  const { grid, column, stretch, showDraft } = props;
  const drag = useRef<EndDrag | undefined>(undefined);
  const value = grid.columns[column]?.value;
  if (value === undefined || findTuplet(grid, column) !== undefined) return null;

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    // The cell under the end must not start to paint.
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      x: event.clientX,
      grid,
      wholeNotes: fractionToNumber(value),
      changed: undefined,
    };
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const now = drag.current;
    if (now === undefined) return;
    const isRightToLeft = getComputedStyle(event.currentTarget).direction === 'rtl';
    const pixels = isRightToLeft ? now.x - event.clientX : event.clientX - now.x;
    const length = nearestLength(now.wholeNotes + pixels / (WHOLE_NOTE_WIDTH_PX * stretch));
    now.changed = changeLength(now.grid, column, length);
    showDraft(now.changed);
  };
  const end = () => {
    drag.current = undefined;
    showDraft(undefined);
  };
  const onPointerUp = () => {
    if (drag.current?.changed !== undefined) props.onDone(drag.current.changed);
    end();
  };
  return (
    <span
      className="phrase-maker-end"
      {...{ onPointerDown, onPointerMove, onPointerUp, onPointerCancel: end }}
    />
  );
}
