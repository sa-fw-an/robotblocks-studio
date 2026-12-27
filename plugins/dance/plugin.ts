import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'dance',
  version: 1,
  api: 2,
  title: 'dance.title',
  description: 'dance.description',
  icon: 'dancer',
  needs: ['music', 'drums'],
  group: 'blocks',
} satisfies PluginInfo;
