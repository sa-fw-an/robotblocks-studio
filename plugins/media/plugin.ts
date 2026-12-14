import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'media',
  version: 1,
  api: 1,
  title: 'media.title',
  description: 'media.description',
  icon: 'image',
  needs: ['stage'],
  optionalNeeds: ['sound', 'music', 'turtle', 'logic'],
} satisfies PluginInfo;
