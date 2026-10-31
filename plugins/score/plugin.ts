import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'score',
  version: 1,
  api: 1,
  title: 'score.title',
  description: 'score.description',
  icon: 'scoreFile',
  needs: ['music'],
  optionalNeeds: ['drums'],
} satisfies PluginInfo;
