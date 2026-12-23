import type { PluginApi } from '@rbs/plugin-api';
import type { ImportedSong, ImportSongService } from '../import-song/services';

/** The song a tune makes, or words that say why it makes none. */
type TuneRead = { song: ImportedSong } | { words: string };

/** Reads a tune in ABC notation with the ABC reader Import Music has, from the `import-abc` plugin. */
export function readTune(api: PluginApi, abc: string): TuneRead {
  const importSong = api.services.get<ImportSongService>('import-song');
  const reader = importSong.listReaders().find((found) => found.extensions.includes('.abc'));
  if (reader === undefined) return { words: api.text.find('tune.noReader') };
  const read = reader.read(new TextEncoder().encode(abc));
  if ('problem' in read) return { words: reader.findText(read.problem) };
  const song = read.songs[0]?.song;
  if (song === undefined || song.parts.length === 0)
    return { words: api.text.find('tune.noNotes') };
  return { song };
}

/** Adds a tune as Start stacks in one edit step, so one undo takes it back. Gives whether it was
 * added, and the words to say. */
export function addTune(api: PluginApi, abc: string): { isAdded: boolean; words: string } {
  const read = readTune(api, abc);
  if ('words' in read) return { isAdded: false, words: read.words };
  const isAdded = api.services.get<ImportSongService>('import-song').addSong(read.song);
  if (!isAdded) return { isAdded, words: api.text.find('tune.noNotes') };
  return { isAdded: true, words: api.text.find('tune.added') };
}
