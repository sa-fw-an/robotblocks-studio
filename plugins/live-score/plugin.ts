import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'live-score',
  version: 1,
  api: 1,
  title: 'live-score.title',
  description: 'live-score.description',
  icon: 'scoreFile',
  needs: ['tools', 'music', 'score'],
  optionalNeeds: ['drums', 'turtle', 'sound', 'logic'],
} satisfies PluginInfo;
