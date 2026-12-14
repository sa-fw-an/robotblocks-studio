import { isPlainObject } from '@rbs/plugin-api';
import type { ProjectBlock } from '@rbs/plugin-api';
import type { MusicPitchesService } from '../music/services';
import type { FoundBlock } from '../tools/services';
import type { Pitch } from './write-blocks';

// A pitch slot saves `{ name, octave }`; a plugged block gives no row.
function pitchOf(block: ProjectBlock): Pitch | undefined {
  const slot = block.slots?.pitch;
  if (block.name !== 'music.pitch' || !isPlainObject(slot)) return undefined;
  if (!('name' in slot) || !('octave' in slot)) return undefined;
  const { name, octave } = slot;
  if (typeof name !== 'string' || typeof octave !== 'number') return undefined;
  return { name, octave };
}

/** A row for each pitch block in the tool block's mouth, highest at the top, each pitch once. Empty when there are none. */
export function readSetupRows(setup: readonly FoundBlock[], pitches: MusicPitchesService): Pitch[] {
  const rows: { pitch: Pitch; semitones: number }[] = [];
  for (const { block } of setup) {
    const pitch = pitchOf(block);
    const semitones = pitch === undefined ? undefined : pitches.semitonesOf(pitch);
    if (pitch === undefined || semitones === undefined) continue;
    if (rows.some((row) => row.semitones === semitones)) continue;
    rows.push({ pitch, semitones });
  }
  return rows
    .toSorted((first, second) => second.semitones - first.semitones)
    .map((row) => row.pitch);
}
