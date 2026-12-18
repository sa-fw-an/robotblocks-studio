import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'code',
  version: 1,
  api: 2,
  title: 'code.title',
  description: 'code.description',
  icon: 'code',
  needs: [],
  // With tools on, Code shows in its Bring things in group; with logic on, the console shows what print blocks print.
  optionalNeeds: ['tools', 'logic'],
  group: 'tools',
} satisfies PluginInfo;
