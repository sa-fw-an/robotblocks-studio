import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'meter-tool',
  version: 1,
  api: 1,
  title: 'meter-tool.title',
  description: 'meter-tool.description',
  icon: 'metronome',
  needs: ['tools', 'music', 'sound'],
} satisfies PluginInfo;
