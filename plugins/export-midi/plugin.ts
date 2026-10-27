import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-midi',
  version: 1,
  api: 1,
  title: 'export-midi.title',
  description: 'export-midi.description',
  needs: ['music'],
} satisfies PluginInfo;
