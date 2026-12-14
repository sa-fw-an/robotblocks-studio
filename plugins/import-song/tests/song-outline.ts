import { readFraction } from '@rbs/plugin-api';
import type { Fraction, ProjectSlotValue } from '@rbs/plugin-api';
import type { NewBlock } from '../../tools/services';
import type { ImportedNote, ImportedPart, ImportedSong } from '../services';
import { songStacks } from '../song-stacks';

const SHARP_NAMES = ['do', 'do#', 're', 're#', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'la#', 'ti'];
export const C4 = 60;
export const E4 = 64;
export const G4 = 67;

/** A stand-in for music's spelling: sharps, and the key's tonic after the name, so a test sees which key spelled it. */
export function spellPitch(semitones: number, key: { tonic: string }) {
  const name = `${SHARP_NAMES[semitones % 12] ?? ''}${key.tonic === 'C' ? '' : ` in ${key.tonic}`}`;
  return { name, octave: Math.floor(semitones / 12) };
}

/** A time written like `3/4`, in whole notes. */
export function time(text: string): Fraction {
  const fraction = readFraction(text);
  if (fraction === undefined) throw new Error(`${text} is not a fraction`);
  return fraction;
}

/** A note of a key, its start and length written like `1/4`. */
export function note(key: number, start: string, length: string): ImportedNote {
  return { key, start: time(start), length: time(length) };
}

/** A piano part of these notes, with any other fields given. */
export function part(notes: ImportedNote[], more: Partial<ImportedPart> = {}): ImportedPart {
  return { name: '', instrument: 'sound.piano', isDrums: false, notes, ...more };
}

// A pitch `{ name: 'do', octave: 4 }` reads as `do 4`.
function slotText(value: ProjectSlotValue): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value !== 'object' || value === null) return '';
  return Object.values(value)
    .map((part) => JSON.stringify(part).replaceAll('"', ''))
    .join(' ');
}

/** Each block as a line, its slot values after its name, the blocks in its mouths indented below it. */
export function outline(block: NewBlock, indent = ''): string[] {
  const slots = Object.values(block.slots ?? {}).map(slotText);
  const line = `${indent}${[block.name, ...slots].join(' ')}`;
  const inside = Object.values(block.inside ?? {}).flat();
  return [line, ...inside.flatMap((child) => outline(child, `${indent}  `))];
}

/** The blocks inside the instrument of the first part's stack, as outline lines. */
export function playedBlocks(song: ImportedSong): string[] {
  const stack = songStacks(song, spellPitch)[0]?.stacks[0];
  if (stack === undefined) return [];
  const instrument = stack.inside?.do?.find((block) => block.name === 'music.set-instrument');
  return (instrument?.inside?.do ?? []).flatMap((block) => outline(block));
}
