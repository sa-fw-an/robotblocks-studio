import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'phrase-maker',
  version: 1,
  api: 1,
  title: 'phrase-maker.title',
  description: 'phrase-maker.description',
  icon: 'grid',
  needs: ['tools', 'sound', 'music', 'logic'],
  optionalNeeds: ['drums', 'turtle'],
} satisfies PluginInfo;
