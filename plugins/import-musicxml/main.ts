import { definePlugin } from '@rbs/plugin-api';
import type { ImportSongService } from '../import-song/services';
import { readMusicXmlSongs } from './read-musicxml';

// MusicXML files open in Import Music, the import-song plugin's one window for every file type.
export default definePlugin({
  start(api) {
    const importSong = api.services.get<ImportSongService>('import-song');
    importSong.addReader({
      extensions: ['.musicxml', '.xml', '.mxl'],
      read: (bytes) => readMusicXmlSongs(bytes, importSong),
      findText: (key) => api.text.find(key),
      announce: (key) => {
        api.announce(key);
      },
    });
  },
});
