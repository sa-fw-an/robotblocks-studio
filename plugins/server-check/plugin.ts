import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'server-check',
  version: 1,
  api: 2,
  title: 'server-check.title',
  description: 'server-check.description',
  icon: 'globe',
  needs: [],
  group: 'app',
} satisfies PluginInfo;
