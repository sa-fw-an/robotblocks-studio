import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'lego-scanner',
  version: 1,
  api: 1,
  title: 'lego-scanner.title',
  description: 'lego-scanner.description',
  icon: 'camera',
  needs: ['tools', 'music', 'sound', 'logic'],
  optionalNeeds: ['camera'],
} satisfies PluginInfo;
