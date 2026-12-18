import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'import-old-project',
  version: 1,
  api: 2,
  title: 'import-old-project.title',
  description: 'import-old-project.description',
  icon: 'upload',
  needs: [],
  group: 'files',
} satisfies PluginInfo;
