import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'sampler',
  version: 1,
  api: 1,
  title: 'sampler.title',
  description: 'sampler.description',
  icon: 'speaker',
  needs: ['tools', 'music', 'sound'],
} satisfies PluginInfo;
