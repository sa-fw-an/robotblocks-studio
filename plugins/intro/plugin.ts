import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'intro',
  version: 1,
  api: 2,
  title: 'intro.title',
  description: 'intro.description',
  icon: 'play',
  needs: [],
  group: 'app',
} satisfies PluginInfo;
