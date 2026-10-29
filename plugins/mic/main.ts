import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundMicService } from '../sound/services';
import loudnessBlock from './blocks/loudness';
import pitchHeardBlock from './blocks/pitch-heard';
import colors from './colors';

const MIC_BLOCKS = new Set(['mic.loudness', 'mic.pitch-heard']);

// `stop` is handed no api, so this is its only way to let go of the microphone (03 §15).
let openMic: SoundMicService | undefined;

function usesMic(api: PluginApi): boolean {
  return Object.values(api.program.read().blocks).some((block) => MIC_BLOCKS.has(block.name));
}

function letGo(): void {
  openMic?.close();
  openMic = undefined;
}

export default definePlugin({
  blocks: [loudnessBlock, pitchHeardBlock],
  palettes: [{ name: 'mic', color: 'mic', icon: 'mic' }],
  colors,
  start(api) {
    // A run that ends by itself never calls `stopped`, so the microphone is let go here too.
    api.messages.on('run.finished', letGo);
  },
  run: {
    // Play is the click that may ask for the microphone; a headless run never asks (04 §11.6, 07 §13.2).
    async prepare(api, run) {
      if (run.isHeadless || !usesMic(api)) return;
      openMic = api.services.get<SoundMicService>('sound.mic');
      const isOpen = await openMic.open();
      if (!isOpen) api.announce('refused');
    },
    stopped: letGo,
  },
  stop: letGo,
});
