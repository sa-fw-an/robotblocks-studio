import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'status',
  version: 1,
  api: 2,
  title: 'status.title',
  description: 'status.description',
  icon: 'table',
  needs: ['tools'],
  optionalNeeds: ['logic', 'music', 'sound'],
  group: 'tools',
} satisfies PluginInfo;
