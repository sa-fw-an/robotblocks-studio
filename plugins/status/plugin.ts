import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'status',
  version: 1,
  api: 1,
  title: 'status.title',
  description: 'status.description',
  icon: 'table',
  needs: ['tools'],
  optionalNeeds: ['music'],
} satisfies PluginInfo;
