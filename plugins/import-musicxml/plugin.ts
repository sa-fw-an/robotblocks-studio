import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'import-musicxml',
  version: 1,
  api: 2,
  title: 'import-musicxml.title',
  description: 'import-musicxml.description',
  icon: 'upload',
  needs: ['import-song'],
  group: 'files',
} satisfies PluginInfo;
