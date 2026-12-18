import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'save-points',
  version: 1,
  api: 2,
  title: 'save-points.title',
  description: 'save-points.description',
  icon: 'bookmark',
  needs: [],
  // With the tools plugin on, Save points shows in its Project group.
  optionalNeeds: ['tools'],
  group: 'tools',
} satisfies PluginInfo;
