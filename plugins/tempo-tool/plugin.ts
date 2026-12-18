import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'tempo-tool',
  version: 1,
  api: 2,
  title: 'tempo-tool.title',
  description: 'tempo-tool.description',
  icon: 'metronome',
  needs: ['tools', 'music', 'sound'],
  group: 'tools',
} satisfies PluginInfo;
