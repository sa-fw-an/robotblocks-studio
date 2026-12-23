import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'lego-scanner',
  version: 1,
  api: 2,
  title: 'lego-scanner.title',
  description: 'lego-scanner.description',
  icon: 'scanBlock',
  needs: ['tools', 'music', 'sound', 'logic'],
  optionalNeeds: ['camera', 'drums'],
  group: 'tools',
} satisfies PluginInfo;
