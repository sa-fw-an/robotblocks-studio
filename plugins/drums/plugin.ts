import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'drums',
  version: 1,
  api: 2,
  title: 'drums.title',
  description: 'drums.description',
  icon: 'cylinder',
  needs: ['sound', 'music'],
  group: 'blocks',
} satisfies PluginInfo;
