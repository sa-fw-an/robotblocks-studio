import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'sensors',
  version: 1,
  api: 1,
  title: 'sensors.title',
  description: 'sensors.description',
  icon: 'cursor',
  needs: ['stage'],
  // A clicked turtle goes by its ensemble name when ensemble is on; turtle tells where a turtle is now.
  optionalNeeds: ['ensemble', 'turtle'],
} satisfies PluginInfo;
