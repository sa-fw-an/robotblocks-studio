import { definePlugin } from '@rbs/plugin-api';
import type { ImportSongService } from '../import-song/services';
import { readAbcSongs } from './read-abc';

// ABC files open in Import Music, the import-song plugin's one window for every file type.
export default definePlugin({
  start(api) {
    const importSong = api.services.get<ImportSongService>('import-song');
    importSong.addReader({
      extensions: ['.abc'],
      read: (bytes) => readAbcSongs(bytes, importSong),
      findText: (key) => api.text.find(key),
      announce: (key) => {
        api.announce(key);
      },
    });
  },
});
