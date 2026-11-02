import { fractionToText, makeFraction } from '@rbs/plugin-api';
import type { PluginApi, ProjectSlotValue } from '@rbs/plugin-api';
import type { NewBlock, ToolsService } from '../tools/services';
import type { GridNote } from './grid-notes';

/** A pitch as the `music.pitch` slot saves it, like `{ name: 'sol', octave: 4 }` (11 §9). */
export type Pitch = { name: string; octave: number };

// Each column of the grid is one 1/8 note.
const COLUMNS_PER_WHOLE_NOTE = 8;

// Every column where a note starts or ends, and the two ends of the grid, in time order.
function findEdges(notes: readonly GridNote[], columnCount: number): number[] {
  const edges = new Set([0, columnCount]);
  for (const note of notes) {
    edges.add(note.start);
    edges.add(note.start + note.length);
  }
  return [...edges].toSorted((first, second) => first - second);
}

// Saved as a note value slot saves it: a whole value as a number, any other as text like `3/8`.
function noteValue(columnCount: number): ProjectSlotValue {
  const value = makeFraction(columnCount, COLUMNS_PER_WHOLE_NOTE);
  return value.bottom === 1 ? value.top : fractionToText(value);
}

// A pitch for each grid note that sounds all through these columns, or a rest when none does.
function noteBetween(
  notes: readonly GridNote[],
  pitches: readonly Pitch[],
  from: number,
  to: number,
) {
  const pitchBlocks = notes
    .filter((note) => note.start <= from && note.start + note.length >= to)
    .flatMap((note) => pitches[note.row] ?? [])
    .map((pitch): NewBlock => ({ name: 'music.pitch', slots: { pitch } }));
  const inside = pitchBlocks.length > 0 ? pitchBlocks : [{ name: 'music.rest' }];
  return { name: 'music.note', slots: { value: noteValue(to - from) }, inside: { do: inside } };
}

/** The note blocks that play the grid: a new `music.note` wherever any grid note starts or ends, so notes that overlap play together. */
export function noteBlocks(
  notes: readonly GridNote[],
  pitches: readonly Pitch[],
  columnCount: number,
): NewBlock[] {
  const edges = findEdges(notes, columnCount);
  return edges.slice(1).map((to, index) => noteBetween(notes, pitches, edges[index] ?? 0, to));
}

/** Writes a "bricks" action holding the grid's note blocks, in one edit step, so one undo takes it back (05 §4.3). */
export function saveNotes(
  api: PluginApi,
  notes: readonly GridNote[],
  pitches: readonly Pitch[],
  columnCount: number,
): void {
  const tools = api.services.get<ToolsService>('tools');
  const blocks = noteBlocks(notes, pitches, columnCount);
  const word = api.text.find('actionName');
  api.program.apply(
    tools.addActionStep(api.program.read(), word, blocks, 'lego-scanner.steps.save'),
  );
}
