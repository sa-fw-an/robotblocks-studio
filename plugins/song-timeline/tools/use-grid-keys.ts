import type { BlockId } from '@rbs/plugin-api';
import { useEffect } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import type { Span } from '../layout';
import { findBox } from '../read-rows';
import type { Row } from '../read-rows';
import { moveByOne, removeChosen } from './box-actions';
import type { Timeline } from './use-timeline';

const STEPS: Record<string, 1 | -1> = { ArrowLeft: -1, ArrowRight: 1 };
const ROW_STEPS: Record<string, 1 | -1> = { ArrowUp: -1, ArrowDown: 1 };

// Another box of the same row.
function boxInRow({ boxes }: Row, index: number, key: string): BlockId | undefined {
  if (key === 'Home') return boxes[0]?.id;
  if (key === 'End') return boxes.at(-1)?.id;
  return boxes[index + (STEPS[key] ?? 0)]?.id;
}

// The box of another row that plays at this moment. A row without boxes is chosen by its Start.
function boxAt(row: Row, spans: readonly Span[], seconds: number): BlockId {
  return (spans.findLast(({ at }) => at <= seconds) ?? spans[0])?.box.id ?? row.start;
}

// Which box a key goes to from the box at `index` of a row.
function boxAfterKey(
  { rows, spans }: Timeline,
  { row, index }: { row: Row; index: number },
  key: string,
): BlockId | undefined {
  const rowStep = ROW_STEPS[key];
  if (rowStep === undefined) return boxInRow(row, index, key);
  const rowIndex = rows.indexOf(row);
  const next = rows[rowIndex + rowStep];
  const at = spans[rowIndex]?.[index]?.at ?? 0;
  return next === undefined ? undefined : boxAt(next, spans[rowIndex + rowStep] ?? [], at);
}

function chooseByKey(timeline: Timeline, chosen: BlockId, key: string): void {
  const row = timeline.rows.find(({ start }) => start === chosen);
  const from = findBox(timeline.rows, chosen) ?? (row && { row, index: 0 });
  if (from !== undefined) timeline.choose(boxAfterKey(timeline, from, key) ?? chosen);
}

const CHOOSING_KEYS = ['Home', 'End', ...Object.keys(STEPS), ...Object.keys(ROW_STEPS)];
const REMOVING_KEYS = ['Delete', 'Backspace'];

function actOnKey(timeline: Timeline, chosen: BlockId, { key, shiftKey }: KeyboardEvent): void {
  const step = STEPS[key];
  if (REMOVING_KEYS.includes(key)) {
    // An empty row is chosen by its Start, and there is no box in it to remove.
    if (findBox(timeline.rows, chosen) !== undefined) removeChosen(timeline, chosen);
  } else if (!shiftKey) chooseByKey(timeline, chosen, key);
  else if (step !== undefined) moveByOne(timeline, chosen, step);
}

/** The timeline's keys: arrows choose a box, Shift with Left or Right moves it, Delete removes it. The focus goes with the chosen box. */
export function useGridKeys(timeline: Timeline, grid: RefObject<HTMLElement | null>) {
  const { chosen, focusNext } = timeline;
  useEffect(() => {
    if (!focusNext.current) return;
    const cell = grid.current?.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]');
    if (cell === null || cell === undefined) return;
    focusNext.current = false;
    cell.focus();
    cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  const focusChosen = () => {
    focusNext.current = true;
  };
  const pressKey = (event: KeyboardEvent) => {
    if (chosen === undefined || event.ctrlKey || event.metaKey || event.altKey) return;
    if (![...CHOOSING_KEYS, ...REMOVING_KEYS].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    focusChosen();
    actOnKey(timeline, chosen, event);
  };
  return { pressKey, focusChosen };
}
