import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'program-blocks',
  version: 1,
  api: 1,
  title: 'program-blocks.title',
  description: 'program-blocks.description',
  icon: 'code',
  needs: ['logic'],
} satisfies PluginInfo;
