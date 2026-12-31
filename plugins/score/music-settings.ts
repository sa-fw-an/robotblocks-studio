import type { StartingMusic } from '../music/services';
import { keySignature } from './key-signature';
import { scoreMeter } from './measures';
import type { PartState } from './part-events';
import type { PlayedNote } from './played-notes';

/** A part starts with what its thread set before its first note, else the project's starting music. */
export function startOf(music: StartingMusic, notes: readonly PlayedNote[]): PartState {
  const first = notes[0]?.change;
  const key = first?.key ?? music.key;
  return {
    key: keySignature(key.tonic, key.mode),
    meter: first?.meter ?? scoreMeter(music.meter),
    tempo: first?.tempo ?? music.tempo,
  };
}
