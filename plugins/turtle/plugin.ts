import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'turtle',
  version: 1,
  api: 1,
  title: 'turtle.title',
  description: 'turtle.description',
  icon: 'pen',
  needs: ['stage'],
  optionalNeeds: ['music'],
} satisfies PluginInfo;
