import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'sensors',
  version: 1,
  api: 1,
  title: 'sensors.title',
  description: 'sensors.description',
  needs: ['stage'],
} satisfies PluginInfo;
