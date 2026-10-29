import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'rhythm-maker',
  version: 1,
  api: 1,
  title: 'rhythm-maker.title',
  description: 'rhythm-maker.description',
  icon: 'ruler',
  needs: ['tools', 'sound', 'music', 'drums', 'logic'],
} satisfies PluginInfo;
