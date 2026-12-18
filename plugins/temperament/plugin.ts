import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'temperament',
  version: 1,
  api: 2,
  title: 'temperament.title',
  description: 'temperament.description',
  icon: 'dial',
  needs: ['tools', 'music', 'sound'],
  group: 'tools',
} satisfies PluginInfo;
