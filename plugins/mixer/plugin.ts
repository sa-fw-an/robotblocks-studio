import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'mixer',
  version: 1,
  api: 2,
  title: 'mixer.title',
  description: 'mixer.description',
  icon: 'sliderRows',
  needs: ['tools', 'sound', 'music'],
  optionalNeeds: ['turtle'],
  group: 'tools',
} satisfies PluginInfo;
