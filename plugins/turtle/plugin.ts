import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'turtle',
  version: 2,
  api: 2,
  title: 'turtle.title',
  description: 'turtle.description',
  icon: 'pen',
  needs: ['stage'],
  optionalNeeds: ['music'],
  group: 'blocks',
} satisfies PluginInfo;
