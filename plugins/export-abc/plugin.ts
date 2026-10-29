import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-abc',
  version: 1,
  api: 1,
  title: 'export-abc.title',
  description: 'export-abc.description',
  icon: 'textFile',
  needs: ['music', 'score'],
} satisfies PluginInfo;
