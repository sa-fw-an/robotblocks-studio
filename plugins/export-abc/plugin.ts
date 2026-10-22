import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-abc',
  version: 1,
  api: 1,
  title: 'export-abc.title',
  description: 'export-abc.description',
  needs: ['music', 'score'],
} satisfies PluginInfo;
