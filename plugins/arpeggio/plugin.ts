import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'arpeggio',
  version: 1,
  api: 1,
  title: 'arpeggio.title',
  description: 'arpeggio.description',
  icon: 'grid',
  needs: ['tools', 'music', 'sound', 'logic'],
} satisfies PluginInfo;
