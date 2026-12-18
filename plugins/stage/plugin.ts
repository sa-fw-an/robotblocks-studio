import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'stage',
  version: 1,
  api: 2,
  title: 'stage.title',
  description: 'stage.description',
  icon: 'stage',
  needs: [],
  group: 'blocks',
} satisfies PluginInfo;
