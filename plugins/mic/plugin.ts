import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'mic',
  version: 1,
  api: 2,
  title: 'mic.title',
  description: 'mic.description',
  icon: 'mic',
  needs: ['sound'],
  group: 'blocks',
} satisfies PluginInfo;
