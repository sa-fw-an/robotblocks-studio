import type { MusicKeyService } from '../music/services';
import { changeBlocks, keySteps } from './change-blocks';
import { countBlocks, partStack } from './part-blocks';
import type { ImportedSong, PartStack } from './services';
import { stepsPerWholeNote } from './song-steps';

/** One Start stack for each part of the song, with its block count, spelling pitches with `spellPitch`. */
export function songStacks(
  song: ImportedSong,
  spellPitch: MusicKeyService['spellPitch'],
): PartStack[] {
  const perWholeNote = stepsPerWholeNote(song);
  const grid = {
    perWholeNote,
    changes: changeBlocks(song.changes, perWholeNote),
    keys: keySteps(song.changes, perWholeNote),
    spellPitch,
  };
  return song.parts.map((part) => {
    const stack = partStack(grid, part);
    return { stack, blockCount: countBlocks(stack) };
  });
}
