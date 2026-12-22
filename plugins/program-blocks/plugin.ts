import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'program-blocks',
  version: 1,
  api: 2,
  title: 'program-blocks.title',
  description: 'program-blocks.description',
  icon: 'blocks',
  needs: ['logic'],
  group: 'blocks',
} satisfies PluginInfo;
