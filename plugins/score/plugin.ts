import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'score',
  version: 1,
  api: 2,
  title: 'score.title',
  description: 'score.description',
  icon: 'scoreFile',
  needs: ['sound', 'music', 'logic'],
  optionalNeeds: ['drums'],
  group: 'files',
} satisfies PluginInfo;
