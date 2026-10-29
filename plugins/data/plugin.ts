import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'data',
  version: 1,
  api: 1,
  title: 'data.title',
  description: 'data.description',
  icon: 'layers',
  needs: ['logic'],
} satisfies PluginInfo;
