import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'pitch-staircase',
  version: 1,
  api: 1,
  title: 'pitch-staircase.title',
  description: 'pitch-staircase.description',
  icon: 'stairs',
  needs: ['tools', 'music', 'sound', 'logic'],
} satisfies PluginInfo;
