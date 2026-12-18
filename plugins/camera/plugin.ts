import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'camera',
  version: 1,
  api: 2,
  title: 'camera.title',
  description: 'camera.description',
  icon: 'camera',
  needs: ['stage', 'media'],
  group: 'blocks',
} satisfies PluginInfo;
