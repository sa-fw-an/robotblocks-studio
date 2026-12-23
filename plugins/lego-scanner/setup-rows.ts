import { isPlainObject } from '@rbs/plugin-api';
import type { ProjectBlock } from '@rbs/plugin-api';
import type { MusicPitchesService } from '../music/services';
import type { FoundBlock } from '../tools/services';
import type { Pitch, Row } from './write-blocks';

// A pitch slot saves `{ name, octave }`; a plugged block gives no row.
function pitchOf(block: ProjectBlock): Pitch | undefined {
  const slot = block.slots?.pitch;
  if (block.name !== 'music.pitch' || !isPlainObject(slot)) return undefined;
  if (!('name' in slot) || !('octave' in slot)) return undefined;
  const { name, octave } = slot;
  if (typeof name !== 'string' || typeof octave !== 'number') return undefined;
  return { name, octave };
}

// A row for each pitch, highest at the top, each pitch once.
function readPitchRows(setup: readonly FoundBlock[], pitches: MusicPitchesService): Pitch[] {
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

// A row for each drum, in the order of their blocks, each drum once. A plugged block gives no row.
function readDrumRows(setup: readonly FoundBlock[]): Row[] {
  const drums = setup
    .filter(({ block }) => block.name === 'drums.play-drum')
    .map(({ block }) => block.slots?.drum)
    .filter((drum) => typeof drum === 'string');
  return [...new Set(drums)].map((drum) => ({ drum }));
}

/** The rows the pitch and drum blocks in the tool block's mouth ask for: pitches with the highest at the top, then drums, while the drums plugin is on. Empty when there are none. */
export function readSetupRows(
  setup: readonly FoundBlock[],
  pitches: MusicPitchesService,
  hasDrums: boolean,
): Row[] {
  return [...readPitchRows(setup, pitches), ...(hasDrums ? readDrumRows(setup) : [])];
}
