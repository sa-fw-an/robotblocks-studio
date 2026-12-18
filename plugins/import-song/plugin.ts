import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'import-song',
  version: 1,
  api: 2,
  title: 'import-song.title',
  description: 'import-song.description',
  icon: 'upload',
  needs: ['tools', 'music', 'drums', 'sound', 'logic', 'score'],
  group: 'files',
} satisfies PluginInfo;
