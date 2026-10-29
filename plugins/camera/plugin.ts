import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'camera',
  version: 1,
  api: 1,
  title: 'camera.title',
  description: 'camera.description',
  icon: 'camera',
  needs: ['stage', 'media'],
} satisfies PluginInfo;
