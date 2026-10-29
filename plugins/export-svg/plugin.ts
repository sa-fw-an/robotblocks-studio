import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-svg',
  version: 1,
  api: 1,
  title: 'export-svg.title',
  description: 'export-svg.description',
  icon: 'curve',
  needs: ['stage'],
} satisfies PluginInfo;
