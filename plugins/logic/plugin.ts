import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'logic',
  version: 1,
  api: 1,
  title: 'logic.title',
  description: 'logic.description',
  icon: 'loop',
  needs: [],
  optionalNeeds: ['music'],
} satisfies PluginInfo;
