import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'sing-along',
  version: 1,
  api: 2,
  title: 'sing-along.title',
  description: 'sing-along.description',
  icon: 'lyrics',
  needs: ['tools', 'music', 'logic', 'score'],
  group: 'tools',
} satisfies PluginInfo;
