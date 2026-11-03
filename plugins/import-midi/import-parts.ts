import type { PluginApi } from '@rbs/plugin-api';
import type { ImportedPart, ImportSongService } from '../import-song/services';
import type { NewBlock, ToolsService } from '../tools/services';
import { midiSong } from './midi-song';
import { readMidi } from './read-midi';

/** One part of the chosen file: what it is, its Start stacks (one for each voice), how many blocks they are, and whether to add it. */
export type SongPart = {
  part: ImportedPart;
  stacks: NewBlock[];
  blockCount: number;
  isChosen: boolean;
};

/** The parts of a MIDI file, every one chosen, or the text key of what is wrong with the file. */
export type ReadParts = { parts: SongPart[] } | { problem: string };

/** Reads a MIDI file's bytes into parts, each with the Start stacks the `import-song` service writes for it. */
export function readParts(api: PluginApi, bytes: Uint8Array): ReadParts {
  const read = readMidi(bytes);
  if ('problem' in read) return read;
  const song = midiSong(read.file);
  if (song.parts.length === 0) return { problem: 'noNotes' };
  const stacks = api.services.get<ImportSongService>('import-song').partStacks(song);
  return {
    parts: song.parts.flatMap((part, index) => {
      const written = stacks[index];
      return written === undefined ? [] : [{ part, ...written, isChosen: true }];
    }),
  };
}

/** Adds the chosen parts' Start stacks side by side, in one edit step, so one undo takes them all back (05 §4.3). */
export function addParts(api: PluginApi, parts: readonly SongPart[]): void {
  const tools = api.services.get<ToolsService>('tools');
  const chosen = parts.filter((part) => part.isChosen);
  const stacks = chosen.flatMap((part) => part.stacks.map((stack) => [stack]));
  api.program.apply(tools.addStacksStep(api.program.read(), stacks, 'import-midi.steps.import'));
}
