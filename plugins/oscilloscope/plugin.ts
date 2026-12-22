import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'oscilloscope',
  version: 1,
  api: 2,
  title: 'oscilloscope.title',
  description: 'oscilloscope.description',
  icon: 'scope',
  needs: ['tools', 'sound'],
  optionalNeeds: ['stage'],
  group: 'tools',
} satisfies PluginInfo;
