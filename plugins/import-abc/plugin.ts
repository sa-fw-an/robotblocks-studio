import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'import-abc',
  version: 1,
  api: 2,
  title: 'import-abc.title',
  description: 'import-abc.description',
  icon: 'upload',
  needs: ['import-song'],
  group: 'files',
} satisfies PluginInfo;
