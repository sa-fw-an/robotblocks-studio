import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'music',
  version: 1,
  api: 1,
  title: 'music.title',
  description: 'music.description',
  needs: ['sound'],
  optionalNeeds: ['stage'],
} satisfies PluginInfo;
