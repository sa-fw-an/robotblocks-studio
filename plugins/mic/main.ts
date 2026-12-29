import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundMicService } from '../sound/services';
import loudnessBlock from './blocks/loudness';
import pitchHeardBlock from './blocks/pitch-heard';
import colors from './colors';

const MIC_BLOCKS = new Set(['mic.loudness', 'mic.pitch-heard']);

// The microphone a run opened, so the plugin closes only one it opened itself.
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
  palettes: [{ name: 'mic', color: 'mic', icon: 'mic', area: 'sensors' }],
  colors,
  start(api) {
    // A run that ends by itself never calls `stopped`, so the microphone is let go here too.
    api.messages.on('run.finished', letGo);
  },
  run: {
    // Play is the click that may ask for the microphone; a headless run never asks.
    async prepare(api, run) {
      if (run.isHeadless || !usesMic(api)) return;
      // Clicking a stack can start a run while Play still asks, without a Stop between them.
      letGo();
      const mic = api.services.get<SoundMicService>('sound.mic');
      openMic = mic;
      const isOpen = await mic.open();
      // After Stop, the answer no longer matters.
      if (!isOpen && openMic === mic) api.announce('refused');
    },
    stopped: letGo,
  },
  stop: letGo,
});
