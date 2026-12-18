import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-svg',
  version: 1,
  api: 2,
  title: 'export-svg.title',
  description: 'export-svg.description',
  icon: 'curve',
  needs: ['stage', 'logic'],
  group: 'files',
} satisfies PluginInfo;
