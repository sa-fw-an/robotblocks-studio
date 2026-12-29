import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'music-keyboard',
  version: 1,
  api: 2,
  title: 'music-keyboard.title',
  description: 'music-keyboard.description',
  icon: 'keys',
  needs: ['tools', 'music', 'sound'],
  optionalNeeds: ['drums'],
  group: 'tools',
} satisfies PluginInfo;
