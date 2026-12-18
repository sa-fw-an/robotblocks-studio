import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'media',
  version: 2,
  api: 2,
  title: 'media.title',
  description: 'media.description',
  icon: 'image',
  needs: ['stage'],
  optionalNeeds: ['sound', 'music', 'turtle', 'logic'],
  group: 'blocks',
} satisfies PluginInfo;
