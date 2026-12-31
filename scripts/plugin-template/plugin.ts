import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: '__name__',
  version: 1,
  api: 2,
  title: '__name__.title',
  description: '__name__.description',
  needs: [],
  group: 'blocks',
} satisfies PluginInfo;
