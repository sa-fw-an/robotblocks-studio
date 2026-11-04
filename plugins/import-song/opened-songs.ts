import type { FileOpener, PluginApi } from '@rbs/plugin-api';
import type { NamedSong, SongReader } from './services';

// The songs of a file opened outside the window, like by Open a file…, until Import Music shows them.
let waitingSongs: NamedSong[] | undefined;
const listeners = new Set<() => void>();

/** The songs waiting for Import Music to show them, given only once, or undefined when none wait. */
export function takeOpenedSongs(): NamedSong[] | undefined {
  const songs = waitingSongs;
  waitingSongs = undefined;
  return songs;
}

/** Calls `listener` whenever a file's songs start waiting. Gives back a function that stops listening. */
export function onOpenedSongs(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A file opener for a reader's file types: it opens Import Music with the file read, its parts ready to choose. */
export function makeSongOpener(api: PluginApi, reader: SongReader): FileOpener {
  return {
    extensions: reader.extensions,
    open: ({ bytes }) => {
      const read = reader.read(bytes);
      if ('problem' in read) return Promise.resolve({ kind: 'problem', key: read.problem });
      waitingSongs = read.songs;
      for (const listener of listeners) listener();
      api.tools.open('import');
      return Promise.resolve({ kind: 'handled' });
    },
  };
}
