import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'chord-builder',
  version: 1,
  api: 1,
  title: 'chord-builder.title',
  description: 'chord-builder.description',
  icon: 'layers',
  needs: ['tools', 'music', 'sound'],
} satisfies PluginInfo;
