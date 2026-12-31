import type { MusicKeyService } from '../music/services';
import { changeBlocks, keySteps } from './change-blocks';
import { partStacks } from './part-blocks';
import type { PartStacks } from './part-blocks';
import type { ImportedSong } from './services';
import { stepsPerWholeNote } from './song-steps';

// A long orchestral score needs a few hundred thousand at most. More could fill the memory.
const MOST_BLOCKS = 1_000_000;

/** The Start stacks of each part of the song, one for each voice, with their block count, spelling
 * pitches with `spellPitch`. Undefined when they are more than a million blocks. */
export function songStacks(
  song: ImportedSong,
  spellPitch: MusicKeyService['spellPitch'],
): PartStacks[] | undefined {
  const perWholeNote = stepsPerWholeNote(song);
  const grid = {
    perWholeNote,
    changes: changeBlocks(song.changes, perWholeNote),
    keys: keySteps(song.changes, perWholeNote),
    spellPitch,
  };
  const written: PartStacks[] = [];
  let blocksLeft = MOST_BLOCKS;
  for (const part of song.parts) {
    const stacks = partStacks(grid, part, blocksLeft);
    if (stacks === undefined) return undefined;
    blocksLeft -= stacks.blockCount;
    written.push(stacks);
  }
  return written;
}
