import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-video',
  version: 1,
  api: 2,
  title: 'export-video.title',
  description: 'export-video.description',
  icon: 'play',
  needs: ['stage'],
  optionalNeeds: ['sound'],
  group: 'files',
} satisfies PluginInfo;
