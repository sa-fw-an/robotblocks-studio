import { fractionToText, makeFraction } from '@rbs/plugin-api';
import type { BlockId, NewBlock, PluginApi, ProjectSlotValue } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService } from '../music/services';
import type { ToolsService } from '../tools/services';
import type { GridNote } from './grid-notes';

/** A pitch as the `music.pitch` slot saves it, like `{ name: 'sol', octave: 4 }`. */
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

/** The blocks that play the grid: a `music.note` wherever any grid note starts or ends, so notes that
 * overlap play together, inside a `music.tie`, so a long note cut by shorter ones is held, not struck again. */
export function tiedNoteBlocks(
  notes: readonly GridNote[],
  pitches: readonly Pitch[],
  columnCount: number,
): NewBlock {
  const edges = findEdges(notes, columnCount);
  const noteParts = edges
    .slice(1)
    .map((to, index) => noteBetween(notes, pitches, edges[index] ?? 0, to));
  return { name: 'music.tie', inside: { do: noteParts } };
}

/** Each pitch in letters spelled for the project's key setting, at the pitch the scanner previews it at. The action
 * can play anywhere, and movable do never moves a letter, so it plays as the scanner previewed it. */
export function spellPitches(
  pitches: readonly Pitch[],
  reader: MusicPitchesService,
  key: MusicKeyService,
): Pitch[] {
  return pitches.map((pitch) => {
    const semitones = reader.semitonesOf(pitch);
    return semitones === undefined ? pitch : key.spellInProjectKey(semitones);
  });
}

/** Writes a "bricks" action holding the grid's note blocks, in one edit step, so one undo takes it back. */
export function saveNotes(
  api: PluginApi,
  { notes, columnCount }: { notes: readonly GridNote[]; columnCount: number },
  pitches: readonly Pitch[],
  toolBlock: BlockId | undefined,
): void {
  const tools = api.services.get<ToolsService>('tools');
  const reader = api.services.get<MusicPitchesService>('music.pitches');
  const spelled = spellPitches(pitches, reader, api.services.get<MusicKeyService>('music.key'));
  const blocks = [tiedNoteBlocks(notes, spelled, columnCount)];
  const word = api.text.find('actionName');
  api.program.apply(
    tools.addActionStep(api.program.read(), { word, blocks }, 'lego-scanner.steps.save', toolBlock),
  );
}
