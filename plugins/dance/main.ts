import { definePlugin } from '@rbs/plugin-api';
import type { DrumsNamesService } from '../drums/services';
import type { MusicNotesService } from '../music/services';
import musicLoudnessBlock from './blocks/music-loudness';
import noteHeightBlock from './blocks/note-height';
import whenDrumPlaysBlock from './blocks/when-drum-plays';
import whenNotePlaysBlock from './blocks/when-note-plays';
import colors from './colors';
import { hearNote, noticeThread } from './hear-notes';
import memory from './memory';

// Only `start` gets this back from the service, so it is kept here for `stop`.
let stopHearing: (() => void) | undefined;

export default definePlugin({
  blocks: [whenDrumPlaysBlock, whenNotePlaysBlock, musicLoudnessBlock, noteHeightBlock],
  palettes: [{ name: 'dance', color: 'dance', icon: 'dancer', area: 'mouse' }],
  triggers: [{ name: 'drumPlayed' }, { name: 'notePlayed' }],
  colors,
  memory,
  start(api) {
    // A block of another plugin plays the note, and its ctx can't reach this service.
    const names = api.services.get<DrumsNamesService>('drums.names');
    stopHearing = api.services.get<MusicNotesService>('music.notes').listen((ctx, note) => {
      hearNote(names, ctx, note);
    });
  },
  stop() {
    stopHearing?.();
    stopHearing = undefined;
  },
  run: {
    threadStarted(_api, ctx) {
      noticeThread(ctx);
    },
  },
});
