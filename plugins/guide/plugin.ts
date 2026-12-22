import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'guide',
  version: 1,
  api: 2,
  title: 'guide.title',
  description: 'guide.description',
  icon: 'book',
  needs: [],
  group: 'app',
} satisfies PluginInfo;
