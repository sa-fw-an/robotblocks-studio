import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'sound',
  version: 1,
  api: 2,
  title: 'sound.title',
  description: 'sound.description',
  icon: 'speaker',
  needs: [],
  group: 'blocks',
} satisfies PluginInfo;
