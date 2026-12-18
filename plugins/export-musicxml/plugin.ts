import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-musicxml',
  version: 1,
  api: 2,
  title: 'export-musicxml.title',
  description: 'export-musicxml.description',
  icon: 'code',
  needs: ['music', 'score', 'logic'],
  group: 'files',
} satisfies PluginInfo;
