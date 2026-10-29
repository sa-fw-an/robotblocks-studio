import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'mode-wheel',
  version: 1,
  api: 1,
  title: 'mode-wheel.title',
  description: 'mode-wheel.description',
  icon: 'wheel',
  needs: ['tools', 'music', 'sound'],
} satisfies PluginInfo;
