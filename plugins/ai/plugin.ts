import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'ai',
  version: 1,
  api: 1,
  title: 'ai.title',
  description: 'ai.description',
  icon: 'sparkle',
  needs: ['tools', 'server-check', 'import-song', 'import-abc', 'code'],
} satisfies PluginInfo;
