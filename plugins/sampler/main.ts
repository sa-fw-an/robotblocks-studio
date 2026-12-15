import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import customSampleBlock from './blocks/custom-sample';
import sampleInstrumentBlock from './blocks/sample-instrument';
import samplerBlock from './blocks/sampler';
import { adjustIncoming } from './incoming';
import { forgetAddedSamples, forgetFileAddresses, registerSamples } from './register-samples';
import { SamplerTool } from './tools/sampler-tool';
import { redrawViews } from './view-redraw';

// Every change can rename a sample or give it another file, so `set instrument` finds what the blocks say.
function followProject(api: PluginApi): void {
  redrawViews();
  void registerSamples(api);
}

export default definePlugin({
  blocks: [samplerBlock, sampleInstrumentBlock, customSampleBlock],
  adjustIncoming,
  templates: [
    // The sampler block with a sound file sample inside, as our sample instrument.
    {
      name: 'sampler',
      palette: 'tools.tools',
      block: { name: 'sampler.sampler', inside: { do: [{ name: 'sampler.sample-instrument' }] } },
      insteadOf: 'sampler.sampler',
    },
  ],
  tools: [
    {
      name: 'sampler',
      title: 'sampler.tool.title',
      icon: 'mic',
      view: SamplerTool,
      minWidth: 320,
      minHeight: 280,
    },
  ],
  // The project can't be read while the base starts, so samples are added on the first change or run.
  start(api) {
    forgetAddedSamples();
    // Another project's files are not needed any more, so their addresses are let go.
    api.messages.on('program.opened', () => {
      forgetFileAddresses();
      followProject(api);
    });
    api.messages.on('program.changed', () => {
      followProject(api);
    });
  },
  stop() {
    forgetFileAddresses();
  },
  run: {
    // Each sample's file is fetched and decoded before run time 0, so its first note is on time.
    async prepare(api) {
      const instruments = await registerSamples(api);
      await api.services.get<SoundService>('sound').load(instruments);
    },
  },
});
