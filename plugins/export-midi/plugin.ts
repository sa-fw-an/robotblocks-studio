import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-midi',
  version: 1,
  api: 2,
  title: 'export-midi.title',
  description: 'export-midi.description',
  icon: 'keys',
  needs: ['music', 'score'],
  group: 'files',
} satisfies PluginInfo;
