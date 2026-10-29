import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-wav',
  version: 1,
  api: 1,
  title: 'export-wav.title',
  description: 'export-wav.description',
  icon: 'wave',
  needs: ['sound'],
} satisfies PluginInfo;
