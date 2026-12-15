import { definePlugin } from '@rbs/plugin-api';
import imageBlock from './blocks/image';
import showBlock from './blocks/show';
import costumeBlock from './blocks/costume';
import clearMediaBlock from './blocks/clear-media';
import speakBlock from './blocks/speak';
import playSoundFileBlock from './blocks/play-sound-file';
import stopSoundFileBlock from './blocks/stop-sound-file';
import { AddFileInput, pickFile } from './add-file';
import colors from './colors';
import {
  findMediaState,
  forgetFiles,
  loadProjectFiles,
  startMedia,
  stopSpeaking,
} from './media-state';
import type { MediaState } from './media-state';
import { adjustIncoming } from './incoming';
import memory from './memory';
import { upgrades } from './upgrades';

// `stop` is handed no api, so this is its only way to reach what `start` made.
let startedState: MediaState | undefined;

export default definePlugin({
  blocks: [
    imageBlock,
    showBlock,
    costumeBlock,
    clearMediaBlock,
    speakBlock,
    playSoundFileBlock,
    stopSoundFileBlock,
  ],
  palettes: [{ name: 'media', color: 'media', icon: 'image' }],
  adjustIncoming,
  colors,
  memory,
  upgrades,
  valueTypes: [{ name: 'picture', toText: () => '' }],
  pieces: [
    {
      name: 'add-file',
      space: 'toolbar.end',
      order: 200,
      label: 'media.add-file.label',
      icon: 'addImage',
      view: AddFileInput,
      act: pickFile,
    },
  ],
  start(api) {
    startedState = startMedia(api);
  },
  stop() {
    if (startedState === undefined) return;
    stopSpeaking(startedState);
    forgetFiles(startedState);
    startedState = undefined;
  },
  run: {
    // A headless run loads the files too, so an export plays the sound files.
    async prepare(api) {
      await loadProjectFiles(api, findMediaState(api));
    },
    stopped(api) {
      stopSpeaking(findMediaState(api));
    },
  },
});
