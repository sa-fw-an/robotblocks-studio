import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'music',
  version: 3,
  api: 2,
  title: 'music.title',
  description: 'music.description',
  icon: 'quaver',
  needs: ['sound'],
  optionalNeeds: ['stage', 'logic'],
  group: 'blocks',
} satisfies PluginInfo;
