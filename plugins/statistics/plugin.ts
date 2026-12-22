import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'statistics',
  version: 1,
  api: 2,
  title: 'statistics.title',
  description: 'statistics.description',
  icon: 'barChart',
  needs: ['tools'],
  group: 'tools',
} satisfies PluginInfo;
