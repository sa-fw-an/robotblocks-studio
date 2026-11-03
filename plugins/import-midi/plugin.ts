import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'import-midi',
  version: 1,
  api: 1,
  title: 'import-midi.title',
  description: 'import-midi.description',
  icon: 'upload',
  needs: ['tools', 'import-song', 'music', 'drums', 'sound', 'logic'],
} satisfies PluginInfo;
