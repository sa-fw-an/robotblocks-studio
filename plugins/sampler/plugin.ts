import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'sampler',
  version: 1,
  api: 1,
  title: 'sampler.title',
  description: 'sampler.description',
  needs: ['tools', 'music', 'sound'],
} satisfies PluginInfo;
