import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import customSampleBlock from './blocks/custom-sample';
import sampleInstrumentBlock from './blocks/sample-instrument';
import samplerBlock from './blocks/sampler';
import { adjustIncoming } from './incoming';
import { forgetAddedSamples, registerSamples } from './register-samples';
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
    for (const message of ['program.opened', 'program.changed']) {
      api.messages.on(message, () => {
        followProject(api);
      });
    }
  },
  run: {
    // Each sample's file is fetched and decoded before run time 0, so its first note is on time (07 §10.1).
    async prepare(api) {
      const instruments = await registerSamples(api);
      await api.services.get<SoundService>('sound').load(instruments);
    },
  },
});
