import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'oscilloscope',
  version: 1,
  api: 1,
  title: 'oscilloscope.title',
  description: 'oscilloscope.description',
  icon: 'wave',
  needs: ['tools', 'sound'],
} satisfies PluginInfo;
