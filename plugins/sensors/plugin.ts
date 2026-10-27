import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'sensors',
  version: 1,
  api: 1,
  title: 'sensors.title',
  description: 'sensors.description',
  needs: ['stage'],
  // A clicked turtle goes by its ensemble name when ensemble is on.
  optionalNeeds: ['ensemble'],
} satisfies PluginInfo;
