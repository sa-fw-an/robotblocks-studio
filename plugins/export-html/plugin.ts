import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-html',
  version: 1,
  api: 2,
  title: 'export-html.title',
  description: 'export-html.description',
  icon: 'globe',
  needs: [],
  group: 'files',
} satisfies PluginInfo;
