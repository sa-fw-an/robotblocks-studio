import { fractionToNumber, isPlainObject, readFraction } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectSlotValue } from '@rbs/plugin-api';
import type { MusicPitchesService } from '../music/services';
import type { FoundBlock } from '../tools/services';

/** A pitch as the `music.pitch` slot saves it, like `{ name: 'do', octave: 4 }`. */
type Pitch = { name: string; octave: number };

/** A note in the tool block's mouth: its note value as the block saves it, like `1/16` or the number 1, its pitch, and the pitch's hertz (undefined when its name isn't a pitch). */
export type SetupNote = { value: string | number; pitch: Pitch; hz: number | undefined };

// The arpeggio block holds a 1/16 note of do 4, and has 4 steps unless given 2 to 20.
const DEFAULT_VALUE = '1/16';
const DEFAULT_PITCH: Pitch = { name: 'do', octave: 4 };
const DEFAULT_COLUMNS = 4;
const FEWEST_COLUMNS = 2;
const MOST_COLUMNS = 20;

// A plugged block reads as nothing: working it out needs a run.
function readPitch(slot: ProjectSlotValue | undefined): Pitch | undefined {
  if (!isPlainObject(slot) || !('name' in slot) || !('octave' in slot)) return undefined;
  const { name, octave } = slot;
  return typeof name === 'string' && typeof octave === 'number' ? { name, octave } : undefined;
}

function readValue(slot: ProjectSlotValue | undefined): string | number | undefined {
  if (typeof slot !== 'string' && typeof slot !== 'number') return undefined;
  const fraction = readFraction(String(slot));
  return fraction !== undefined && fractionToNumber(fraction) > 0 ? slot : undefined;
}

function hertzOf(pitches: MusicPitchesService, pitch: Pitch): number | undefined {
  const semitones = pitches.semitonesOf(pitch);
  return semitones === undefined ? undefined : pitches.hertzOfSemitones(semitones);
}

/** Each note in the tool block's mouth with its first pitch, in order; do 4 at 1/16 when there are none. */
export function readSetupNotes(
  setup: readonly FoundBlock[],
  pitches: MusicPitchesService,
): SetupNote[] {
  const notes: SetupNote[] = [];
  let value: string | number | undefined;
  for (const { block } of setup) {
    if (block.name === 'music.note') value = readValue(block.slots?.value);
    const pitch = block.name === 'music.pitch' ? readPitch(block.slots?.pitch) : undefined;
    if (value === undefined || pitch === undefined) continue;
    notes.push({ value, pitch, hz: hertzOf(pitches, pitch) });
    value = undefined;
  }
  if (notes.length > 0) return notes;
  return [{ value: DEFAULT_VALUE, pitch: DEFAULT_PITCH, hz: hertzOf(pitches, DEFAULT_PITCH) }];
}

/** How many steps the grid has: the tool block's `columns` slot, when it is a whole number from 2 to 20. */
export function readColumnCount(project: Project, toolBlock: BlockId | undefined): number {
  const columns = toolBlock === undefined ? undefined : project.blocks[toolBlock]?.slots?.columns;
  const isUsable = typeof columns === 'number' && Number.isInteger(columns);
  return isUsable && columns >= FEWEST_COLUMNS && columns <= MOST_COLUMNS
    ? columns
    : DEFAULT_COLUMNS;
}
