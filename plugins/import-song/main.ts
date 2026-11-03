import { definePlugin } from '@rbs/plugin-api';
import type { MusicKeyService } from '../music/services';
import type { ImportSongService } from './services';
import { songStacks } from './song-stacks';

// Each importer, like MIDI Import, reads its own file type and hands the song here, so all write blocks one way.
export default definePlugin({
  start(api) {
    const service: ImportSongService = {
      partStacks: (song) =>
        songStacks(song, (semitones, key) =>
          api.services.get<MusicKeyService>('music.key').spellPitch(semitones, key),
        ),
    };
    api.services.provide('import-song', service);
  },
});
