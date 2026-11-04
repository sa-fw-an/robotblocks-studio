import { definePlugin } from '@rbs/plugin-api';
import type { ImportSongService } from '../import-song/services';
import { readAbcSongs } from './read-abc';

// ABC files open in Import Music, the import-song plugin's one window for every file type,
// from its own file picker or from the app's Open a file…. Its problems are said in this plugin's words.
export default definePlugin({
  start(api) {
    const importSong = api.services.get<ImportSongService>('import-song');
    const read = (bytes: Uint8Array) => readAbcSongs(bytes, importSong);
    importSong.addReader({ extensions: ['.abc'], read }, api);
  },
});
