import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import importMusicBlock from './blocks/import-music';
import { generalMidiOf } from './general-midi';
import { graceLengths } from './grace-notes';
import { makeSongOpener } from './opened-songs';
import { playOrder } from './play-order';
import { addParts, songParts } from './song-parts';
import type { ImportSongService, SongFileType, SongReader } from './services';
import { volumeOf } from './dynamic-volumes';
import { drumOnStaff } from './staff-drums';
import { ImportView } from './tools/import-view';
import { writtenPitch } from './written-pitch';

// A window opens at its smallest size, so this fits the buttons and a table of a few parts.
const MIN_WIDTH = 480;
const MIN_HEIGHT = 360;

function withReaderWords(fileType: SongFileType, readerApi: PluginApi): SongReader {
  return {
    ...fileType,
    findText: (key) => readerApi.text.find(key),
    announce: (key) => {
      readerApi.announce(key);
    },
  };
}

// Each file type comes from its own plugin, like MIDI from import-midi, so all share one window and write blocks one way.
export default definePlugin({
  blocks: [importMusicBlock],
  tools: [
    {
      name: 'import',
      title: 'import-song.title',
      icon: 'upload',
      description: 'import-song.toolLine',
      group: 'tools.bring',
      color: 'music.pitch',
      view: ImportView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  start(api) {
    const readers: SongReader[] = [];
    const service: ImportSongService = {
      addReader: (fileType, readerApi) => {
        const reader = withReaderWords(fileType, readerApi);
        readers.push(reader);
        // Added by the reader plugin, so its problems are the reader's text keys, and it goes when that plugin stops.
        readerApi.files.addOpener(makeSongOpener(api, reader));
      },
      listReaders: () => [...readers],
      addSong: (song) => {
        const parts = songParts(api, song);
        if (parts === undefined) return false;
        addParts(api, parts);
        return true;
      },
      ...generalMidiOf(api),
      drumOnStaff,
      graceLengths,
      playOrder,
      writtenPitch,
      volumeOf,
    };
    api.services.provide('import-song', service);
  },
});
