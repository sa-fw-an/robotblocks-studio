import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-blocks-image',
  version: 1,
  api: 2,
  title: 'export-blocks-image.title',
  description: 'export-blocks-image.description',
  icon: 'blocks',
  needs: [],
  group: 'files',
} satisfies PluginInfo;
