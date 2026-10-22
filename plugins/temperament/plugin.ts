import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'temperament',
  version: 1,
  api: 1,
  title: 'temperament.title',
  description: 'temperament.description',
  needs: ['tools', 'music', 'sound'],
} satisfies PluginInfo;
