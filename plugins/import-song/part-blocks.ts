import type { MusicKeyService } from '../music/services';
import type { NewBlock } from '../tools/services';
import type { Key, TimedChange } from './change-blocks';
import { isSameStyle, styledBlocks, styleOf } from './note-styles';
import type { NoteStyle } from './note-styles';
import { findSegments, isHeldAcross, stepNotes } from './part-segments';
import type { Segment, StepNote } from './part-segments';
import type { ImportedPart, SongPitch } from './services';
import { noteValueOf } from './song-steps';
import { splitVoices } from './voices';

/** What every part of one song shares: its steps, its changes, and how to spell its pitches. */
export type SongGrid = {
  perWholeNote: number;
  changes: TimedChange[];
  keys: { step: number; key: Key }[];
  spellPitch: MusicKeyService['spellPitch'];
};

// MIDI key 12 is C0, so key 60, middle C, is C4.
const C0_KEY = 12;
// A song that names no key is spelled in C major.
const NO_KEY: Key = { tonic: 'C', mode: 'major' };

function keyAt(grid: SongGrid, step: number): Key {
  return grid.keys.findLast((keyChange) => keyChange.step <= step)?.key ?? NO_KEY;
}

function uniqueBy<Item>(items: readonly Item[], keyOf: (item: Item) => string | number): Item[] {
  const seen = new Set<string | number>();
  const unique: Item[] = [];
  for (const item of items) {
    if (seen.has(keyOf(item))) continue;
    seen.add(keyOf(item));
    unique.push(item);
  }
  return unique;
}

// The file's own spelling when it has one, else the key's, like mi♯ in F♯ major.
function soundBlocks(grid: SongGrid, segment: Segment, isDrums: boolean): NewBlock[] {
  if (segment.notes.length === 0) return [{ name: 'music.rest' }];
  if (isDrums) {
    const drums = uniqueBy(
      segment.notes.flatMap((note) => note.drum ?? []),
      (drum) => drum,
    );
    return drums.map((drum) => ({ name: 'drums.play-drum', slots: { drum } }));
  }
  const key = keyAt(grid, segment.from);
  const notes = uniqueBy(segment.notes, (note) => note.key).toSorted(
    (first, second) => first.key - second.key,
  );
  return notes.map((note) => {
    const pitch: SongPitch = note.pitch ?? grid.spellPitch(note.key - C0_KEY, key);
    return { name: 'music.pitch', slots: { pitch } };
  });
}

function noteBlock(grid: SongGrid, segment: Segment, isDrums: boolean): NewBlock {
  return {
    name: 'music.note',
    slots: { value: noteValueOf(segment.to - segment.from, grid.perWholeNote) },
    inside: { do: soundBlocks(grid, segment, isDrums) },
  };
}

// The notes a note is held across go in one tie, so the held note sounds once, for all its length.
// A change the run starts with stays before the tie; one between its notes stays between them.
function runBlocks(run: readonly NewBlock[]): NewBlock[] {
  const firstNote = run.findIndex((block) => block.name === 'music.note');
  if (firstNote === -1) return [...run];
  const changes = run.slice(0, firstNote);
  const played = run.slice(firstNote);
  if (played.length === 1) return [...run];
  return [...changes, { name: 'music.tie', inside: { do: played } }];
}

// The tempo, meter and key changes at this step. A key spells pitches, so a drum part needs none.
function changesAt(grid: SongGrid, step: number, isDrums: boolean): NewBlock[] {
  return grid.changes
    .filter((change) => change.step === step)
    .map((change) => change.block)
    .filter((block) => !isDrums || block.name !== 'music.set-key');
}

type StyledSegment = { segment: Segment; style: NoteStyle };

// A tie keeps its style, so a held note is never struck again by a new holder.
function nextStyle(last: StyledSegment | undefined, segment: Segment): NoteStyle {
  if (last !== undefined && isHeldAcross(last.segment, segment)) return last.style;
  return styleOf(segment, last?.style);
}

// Notes are gathered into runs that a held note joins, and runs into holders of one style; a new
// style ends the run. The changes at step 0 are not here: they go first in the stack.
function bodyBlocks(grid: SongGrid, segments: readonly Segment[], isDrums: boolean): NewBlock[] {
  const blocks: NewBlock[] = [];
  let styled: NewBlock[] = [];
  let run: NewBlock[] = [];
  let last: StyledSegment | undefined;
  for (const segment of segments) {
    const style = nextStyle(last, segment);
    if (last !== undefined && !isSameStyle(last.style, style)) {
      blocks.push(...styledBlocks(last.style, [...styled, ...runBlocks(run)]));
      styled = [];
      run = [];
    } else if (last !== undefined && !isHeldAcross(last.segment, segment)) {
      styled.push(...runBlocks(run));
      run = [];
    }
    const changes = segment.from === 0 ? [] : changesAt(grid, segment.from, isDrums);
    run.push(...changes, noteBlock(grid, segment, isDrums));
    last = { segment, style };
  }
  if (last === undefined) return [];
  return [...blocks, ...styledBlocks(last.style, [...styled, ...runBlocks(run)])];
}

// One voice's Start stack: the song's starting tempo, meter and key, then the part's instrument
// holding the voice's notes. A drum part needs no instrument.
function voiceStack(grid: SongGrid, part: ImportedPart, notes: StepNote[], name: string): NewBlock {
  const changeSteps = grid.changes.map((change) => change.step);
  const body = bodyBlocks(grid, findSegments(notes, changeSteps, part.isDrums), part.isDrums);
  const instrument: NewBlock = {
    name: 'music.set-instrument',
    slots: { instrument: part.instrument },
    inside: { do: body },
  };
  const inside = {
    do: [...changesAt(grid, 0, part.isDrums), ...(part.isDrums ? body : [instrument])],
  };
  if (name === '') return { name: 'logic.start', inside };
  return { name: 'logic.start', slots: { name }, inside };
}

// The first voice takes the part's name; the next ones add their number, like "Piano 2".
function voiceName(part: ImportedPart, index: number): string {
  if (index === 0 || part.name === '') return part.name;
  return `${part.name} ${String(index + 1)}`;
}

/** One Start stack for each voice of a part, so a note held while another key is struck again is
 * held, not struck again. Each voice has every change at its time, so the voices keep together. */
export function partStacks(grid: SongGrid, part: ImportedPart): NewBlock[] {
  const notes = stepNotes(part.notes, grid.perWholeNote);
  // A drum is never held, so a drum part needs no more voices.
  const voices = part.isDrums ? [notes] : splitVoices(notes);
  return voices.map((voiceNotes, index) =>
    voiceStack(grid, part, voiceNotes, voiceName(part, index)),
  );
}

/** How many blocks a block is, with every block inside it. */
export function countBlocks(block: NewBlock): number {
  const inside = Object.values(block.inside ?? {}).flat();
  return 1 + inside.reduce((count, child) => count + countBlocks(child), 0);
}
