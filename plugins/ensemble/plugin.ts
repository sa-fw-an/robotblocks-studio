import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'ensemble',
  version: 1,
  api: 2,
  title: 'ensemble.title',
  description: 'ensemble.description',
  icon: 'people',
  needs: ['logic'],
  // The turtle service draws through the calling block's ctx, so ensemble may reach the stage too.
  optionalNeeds: ['turtle', 'data', 'stage', 'music'],
  group: 'blocks',
} satisfies PluginInfo;
