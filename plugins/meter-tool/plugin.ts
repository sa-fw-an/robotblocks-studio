import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'meter-tool',
  version: 1,
  api: 2,
  title: 'meter-tool.title',
  description: 'meter-tool.description',
  icon: 'dividedCircle',
  needs: ['tools', 'music', 'sound'],
  group: 'tools',
} satisfies PluginInfo;
