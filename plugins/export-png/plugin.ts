import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-png',
  version: 1,
  api: 2,
  title: 'export-png.title',
  description: 'export-png.description',
  icon: 'image',
  needs: ['stage'],
  group: 'files',
} satisfies PluginInfo;
