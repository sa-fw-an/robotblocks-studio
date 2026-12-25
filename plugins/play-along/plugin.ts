import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'play-along',
  version: 1,
  api: 2,
  title: 'play-along.title',
  description: 'play-along.description',
  icon: 'fallingBars',
  needs: ['tools', 'music', 'sound'],
  optionalNeeds: ['score'],
  group: 'tools',
} satisfies PluginInfo;
