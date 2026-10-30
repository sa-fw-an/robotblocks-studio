import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'music',
  version: 2,
  api: 1,
  title: 'music.title',
  description: 'music.description',
  icon: 'quaver',
  needs: ['sound'],
  optionalNeeds: ['stage', 'logic'],
} satisfies PluginInfo;
