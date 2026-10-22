import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'ensemble',
  version: 1,
  api: 1,
  title: 'ensemble.title',
  description: 'ensemble.description',
  needs: ['logic'],
  optionalNeeds: ['turtle', 'data'],
} satisfies PluginInfo;
