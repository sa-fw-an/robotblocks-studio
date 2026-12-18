import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'import-midi',
  version: 1,
  api: 2,
  title: 'import-midi.title',
  description: 'import-midi.description',
  icon: 'upload',
  needs: ['import-song'],
  group: 'files',
} satisfies PluginInfo;
