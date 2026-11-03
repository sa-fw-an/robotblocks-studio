import type { MusicKeyService } from '../music/services';
import type { NewBlock } from '../tools/services';
import type { Key, TimedChange } from './change-blocks';
import { findSegments, isHeldAcross, stepNotes } from './part-segments';
import type { Segment } from './part-segments';
import type { ImportedPart, SongPitch } from './services';
import { noteValueOf } from './song-steps';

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

// Notes are gathered into runs that a held note joins. The changes at step 0 are not here:
// they go first in the stack.
function bodyBlocks(grid: SongGrid, segments: readonly Segment[], isDrums: boolean): NewBlock[] {
  const blocks: NewBlock[] = [];
  let run: NewBlock[] = [];
  let last: Segment | undefined;
  for (const segment of segments) {
    if (last !== undefined && !isHeldAcross(last, segment)) {
      blocks.push(...runBlocks(run));
      run = [];
    }
    const changes = segment.from === 0 ? [] : changesAt(grid, segment.from, isDrums);
    run.push(...changes, noteBlock(grid, segment, isDrums));
    last = segment;
  }
  return [...blocks, ...runBlocks(run)];
}

/** The Start stack that plays one part, named after it: the song's starting tempo, meter and key,
 * then the part's instrument holding its notes. A drum part needs no instrument. */
export function partStack(grid: SongGrid, part: ImportedPart): NewBlock {
  const changeSteps = grid.changes.map((change) => change.step);
  const notes = stepNotes(part.notes, grid.perWholeNote);
  const body = bodyBlocks(grid, findSegments(notes, changeSteps, part.isDrums), part.isDrums);
  const instrument: NewBlock = {
    name: 'music.set-instrument',
    slots: { instrument: part.instrument },
    inside: { do: body },
  };
  const inside = {
    do: [...changesAt(grid, 0, part.isDrums), ...(part.isDrums ? body : [instrument])],
  };
  if (part.name === '') return { name: 'logic.start', inside };
  return { name: 'logic.start', slots: { name: part.name }, inside };
}

/** How many blocks a block is, with every block inside it. */
export function countBlocks(block: NewBlock): number {
  const inside = Object.values(block.inside ?? {}).flat();
  return 1 + inside.reduce((count, child) => count + countBlocks(child), 0);
}
