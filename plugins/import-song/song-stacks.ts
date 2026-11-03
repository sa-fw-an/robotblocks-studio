import type { MusicKeyService } from '../music/services';
import { changeBlocks, keySteps } from './change-blocks';
import { countBlocks, partStacks } from './part-blocks';
import type { ImportedSong, PartStacks } from './services';
import { stepsPerWholeNote } from './song-steps';

/** The Start stacks of each part of the song, one for each voice, with their block count, spelling pitches with `spellPitch`. */
export function songStacks(
  song: ImportedSong,
  spellPitch: MusicKeyService['spellPitch'],
): PartStacks[] {
  const perWholeNote = stepsPerWholeNote(song);
  const grid = {
    perWholeNote,
    changes: changeBlocks(song.changes, perWholeNote),
    keys: keySteps(song.changes, perWholeNote),
    spellPitch,
  };
  return song.parts.map((part) => {
    const stacks = partStacks(grid, part);
    const blockCount = stacks.reduce((count, stack) => count + countBlocks(stack), 0);
    return { stacks, blockCount };
  });
}
