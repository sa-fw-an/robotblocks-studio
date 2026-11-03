import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'import-abc',
  version: 1,
  api: 1,
  title: 'import-abc.title',
  description: 'import-abc.description',
  icon: 'upload',
  needs: ['import-song'],
} satisfies PluginInfo;
