import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'pitch-staircase',
  version: 1,
  api: 2,
  title: 'pitch-staircase.title',
  description: 'pitch-staircase.description',
  icon: 'stairs',
  needs: ['tools', 'music', 'sound', 'logic'],
  group: 'tools',
} satisfies PluginInfo;
