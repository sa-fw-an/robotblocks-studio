import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'sampler',
  version: 1,
  api: 2,
  title: 'sampler.title',
  description: 'sampler.description',
  icon: 'soundBars',
  needs: ['tools', 'music', 'sound'],
  group: 'tools',
} satisfies PluginInfo;
