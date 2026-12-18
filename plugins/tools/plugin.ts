import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'tools',
  version: 1,
  api: 2,
  title: 'tools.title',
  description: 'tools.description',
  icon: 'tool',
  needs: [],
  group: 'blocks',
} satisfies PluginInfo;
