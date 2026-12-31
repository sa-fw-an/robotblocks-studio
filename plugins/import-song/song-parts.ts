import { applyAndShow } from '@rbs/plugin-api';
import type { NewBlock, PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService } from '../music/services';
import type { ToolsService } from '../tools/services';
import type { ImportedPart, ImportedSong } from './services';
import { songStacks } from './song-stacks';
import { hasTooOddLengths } from './song-steps';
import { joinTies } from './tied-notes';

/** One part of the chosen song: what it is, its Start stacks (one for each voice), how many blocks they are, and whether to add it. */
export type SongPart = {
  part: ImportedPart;
  stacks: NewBlock[];
  blockCount: number;
  isChosen: boolean;
};

/** The parts of a song, every one chosen, each with its ties joined and the Start stacks written for it.
 * Undefined when its note lengths are too odd to write as blocks, or it needs too many blocks. */
export function songParts(api: PluginApi, song: ImportedSong): SongPart[] | undefined {
  if (hasTooOddLengths(song)) return undefined;
  const key = api.services.get<MusicKeyService>('music.key');
  const joined = joinTies(song);
  const stacks = songStacks(joined, (semitones, songKey) => key.spellPitch(semitones, songKey));
  if (stacks === undefined) return undefined;
  return joined.parts.flatMap((part, index) => {
    const written = stacks[index];
    return written === undefined ? [] : [{ part, ...written, isChosen: true }];
  });
}

/** Adds the chosen parts' Start stacks side by side, in one edit step, so one undo takes them all back. */
export function addParts(api: PluginApi, parts: readonly SongPart[]): void {
  const tools = api.services.get<ToolsService>('tools');
  const chosen = parts.filter((part) => part.isChosen);
  const stacks = chosen.flatMap((part) => part.stacks.map((stack) => [stack]));
  applyAndShow(api, tools.addStacksStep(api.program.read(), stacks, 'import-song.steps.import'));
}
