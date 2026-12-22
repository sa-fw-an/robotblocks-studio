import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'arpeggio',
  version: 1,
  api: 2,
  title: 'arpeggio.title',
  description: 'arpeggio.description',
  icon: 'rolledChord',
  needs: ['tools', 'music', 'sound', 'logic'],
  group: 'tools',
} satisfies PluginInfo;
