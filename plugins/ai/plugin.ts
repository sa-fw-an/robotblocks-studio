import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'ai',
  version: 1,
  api: 2,
  title: 'ai.title',
  description: 'ai.description',
  icon: 'chat',
  needs: ['tools', 'server-check', 'import-song', 'import-abc', 'code'],
  optionalNeeds: ['sound'],
  serverFeature: 'ai',
  group: 'tools',
} satisfies PluginInfo;
