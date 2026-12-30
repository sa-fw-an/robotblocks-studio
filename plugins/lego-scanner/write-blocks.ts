import { applyAndShow, fractionToText, makeFraction } from '@rbs/plugin-api';
import type { BlockId, NewBlock, PluginApi, ProjectSlotValue } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService } from '../music/services';
import type { ToolsService } from '../tools/services';
import type { GridNote } from './grid-notes';

/** A pitch as the `music.pitch` slot saves it, like `{ name: 'sol', octave: 4 }`. */
export type Pitch = { name: string; octave: number };

/** What one row of the grid plays: a pitch, or a drum by its short name, like `kick`. */
export type Row = Pitch | { drum: string };

// Each column of the grid is one 1/8 note.
const COLUMNS_PER_WHOLE_NOTE = 8;

// A drum is hit once, where its brick starts; a pitch sounds for the whole brick.
function blockOfRow(row: Row, isStart: boolean): NewBlock[] {
  if (!('drum' in row)) return [{ name: 'music.pitch', slots: { pitch: row } }];
  return isStart ? [{ name: 'drums.play-drum', slots: { drum: row.drum } }] : [];
}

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

// The pitches that sound all through these columns and the drums hit at their start, or a rest when there are none.
function noteBetween(notes: readonly GridNote[], rows: readonly Row[], from: number, to: number) {
  const soundBlocks = notes
    .filter((note) => note.start <= from && note.start + note.length >= to)
    .flatMap((note) => {
      const row = rows[note.row];
      return row === undefined ? [] : blockOfRow(row, note.start === from);
    });
  const inside = soundBlocks.length > 0 ? soundBlocks : [{ name: 'music.rest' }];
  return { name: 'music.note', slots: { value: noteValue(to - from) }, inside: { do: inside } };
}

// The columns where a drum is hit. A tie joins its notes into one and would move a later hit to its start,
// so each hit begins a new tie. A pitch still sounding then is struck again.
function findDrumStarts(notes: readonly GridNote[], rows: readonly Row[]): number[] {
  return notes.filter((note) => 'drum' in (rows[note.row] ?? {})).map((note) => note.start);
}

/** The blocks that play the grid: a `music.note` wherever any grid note starts or ends, so notes that
 * overlap play together, inside a `music.tie`, so a long note cut by shorter ones is held, not struck again. */
export function tiedNoteBlocks(
  notes: readonly GridNote[],
  rows: readonly Row[],
  columnCount: number,
): NewBlock[] {
  const edges = findEdges(notes, columnCount);
  const drumStarts = findDrumStarts(notes, rows);
  const ties: NewBlock[][] = [];
  edges.slice(1).forEach((to, index) => {
    const from = edges[index] ?? 0;
    if (index === 0 || drumStarts.includes(from)) ties.push([]);
    ties.at(-1)?.push(noteBetween(notes, rows, from, to));
  });
  return ties.map((noteParts) => ({ name: 'music.tie', inside: { do: noteParts } }));
}

/** Each pitch row in letters spelled for the project's key setting, at the pitch the scanner previews it at. The action
 * can play anywhere, and movable do never moves a letter, so it plays as the scanner previewed it. */
export function spellRows(
  rows: readonly Row[],
  reader: MusicPitchesService,
  key: MusicKeyService,
): Row[] {
  return rows.map((row) => {
    const semitones = 'drum' in row ? undefined : reader.semitonesOf(row);
    return semitones === undefined ? row : key.spellInProjectKey(semitones);
  });
}

/** Writes a "bricks" action holding the grid's note blocks, in one edit step, so one undo takes it back. */
export function saveNotes(
  api: PluginApi,
  { notes, columnCount }: { notes: readonly GridNote[]; columnCount: number },
  rows: readonly Row[],
  toolBlock: BlockId | undefined,
): void {
  const tools = api.services.get<ToolsService>('tools');
  const reader = api.services.get<MusicPitchesService>('music.pitches');
  const spelled = spellRows(rows, reader, api.services.get<MusicKeyService>('music.key'));
  const blocks = tiedNoteBlocks(notes, spelled, columnCount);
  const word = api.text.find('actionName');
  applyAndShow(
    api,
    tools.addActionStep(api.program.read(), { word, blocks }, 'lego-scanner.steps.save', toolBlock),
  );
}
