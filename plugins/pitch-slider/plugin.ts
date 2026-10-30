import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'pitch-slider',
  version: 1,
  api: 1,
  title: 'pitch-slider.title',
  description: 'pitch-slider.description',
  icon: 'slider',
  needs: ['tools', 'music', 'sound', 'logic'],
} satisfies PluginInfo;
