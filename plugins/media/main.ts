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
import { adjustIncoming } from './incoming';
import memory from './memory';
import { upgrades } from './upgrades';

export default definePlugin({
  privacy: 'media.privacy',
  blocks: [
    imageBlock,
    showBlock,
    costumeBlock,
    clearMediaBlock,
    speakBlock,
    playSoundFileBlock,
    stopSoundFileBlock,
  ],
  palettes: [{ name: 'media', color: 'media', icon: 'image', area: 'media' }],
  adjustIncoming,
  colors,
  memory,
  upgrades,
  pieces: [
    {
      name: 'add-file',
      space: 'add.menu',
      order: 0,
      label: 'media.add-file.label',
      icon: 'addImage',
      view: AddFileInput,
      act: pickFile,
    },
  ],
  start(api) {
    const state = startMedia(api);
    // Another project's files are not needed any more.
    api.messages.on('program.opened', () => {
      forgetFiles(state);
    });
  },
  stop(api) {
    const state = findMediaState(api);
    stopSpeaking(state);
    forgetFiles(state);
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
