import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'pitch-drum-matrix',
  version: 1,
  api: 2,
  title: 'pitch-drum-matrix.title',
  description: 'pitch-drum-matrix.description',
  icon: 'crossings',
  needs: ['tools', 'music', 'drums', 'sound'],
  group: 'tools',
} satisfies PluginInfo;
