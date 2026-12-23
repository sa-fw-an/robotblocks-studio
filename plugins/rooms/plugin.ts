import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'rooms',
  version: 1,
  api: 2,
  title: 'rooms.title',
  description: 'rooms.description',
  icon: 'people',
  needs: ['server-check'],
  serverFeature: 'rooms',
  group: 'tools',
} satisfies PluginInfo;
