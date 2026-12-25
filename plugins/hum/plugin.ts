import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'hum',
  version: 1,
  api: 2,
  title: 'hum.title',
  description: 'hum.description',
  icon: 'hum',
  needs: ['tools', 'music', 'sound'],
  group: 'tools',
} satisfies PluginInfo;
