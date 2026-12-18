import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'lessons',
  version: 1,
  api: 2,
  title: 'lessons.title',
  description: 'lessons.description',
  icon: 'compass',
  needs: [],
  group: 'tools',
} satisfies PluginInfo;
