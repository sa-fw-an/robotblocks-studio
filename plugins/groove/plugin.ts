import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'groove',
  version: 1,
  api: 2,
  title: 'groove.title',
  description: 'groove.description',
  icon: 'unevenTicks',
  needs: ['tools', 'music'],
  group: 'tools',
} satisfies PluginInfo;
