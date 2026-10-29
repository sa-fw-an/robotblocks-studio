import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-musicxml',
  version: 1,
  api: 1,
  title: 'export-musicxml.title',
  description: 'export-musicxml.description',
  icon: 'code',
  needs: ['music', 'score'],
} satisfies PluginInfo;
