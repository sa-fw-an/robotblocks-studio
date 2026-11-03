import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'import-song',
  version: 1,
  api: 1,
  title: 'import-song.title',
  description: 'import-song.description',
  icon: 'blocks',
  needs: ['music'],
} satisfies PluginInfo;
