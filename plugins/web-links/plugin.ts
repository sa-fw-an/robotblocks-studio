import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'web-links',
  version: 1,
  api: 2,
  title: 'web-links.title',
  description: 'web-links.description',
  icon: 'globe',
  needs: [],
  group: 'blocks',
} satisfies PluginInfo;
