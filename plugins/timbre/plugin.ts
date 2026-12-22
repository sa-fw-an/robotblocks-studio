import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'timbre',
  version: 2,
  api: 2,
  title: 'timbre.title',
  description: 'timbre.description',
  icon: 'faders',
  needs: ['tools', 'music', 'sound'],
  optionalNeeds: ['logic'],
  group: 'tools',
} satisfies PluginInfo;
