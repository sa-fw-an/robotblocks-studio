import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'temperament',
  version: 1,
  api: 2,
  title: 'temperament.title',
  description: 'temperament.description',
  icon: 'tuningFork',
  needs: ['tools', 'music', 'sound'],
  optionalNeeds: ['logic'],
  group: 'tools',
} satisfies PluginInfo;
