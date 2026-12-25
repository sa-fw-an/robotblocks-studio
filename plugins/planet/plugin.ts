import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'planet',
  version: 1,
  api: 2,
  title: 'planet.title',
  description: 'planet.description',
  icon: 'globe',
  needs: ['server-check'],
  optionalNeeds: ['stage', 'save-points', 'qr-code'],
  serverFeature: 'planet',
  linkNames: ['id', 'repo', 'playlist'],
  group: 'tools',
} satisfies PluginInfo;
