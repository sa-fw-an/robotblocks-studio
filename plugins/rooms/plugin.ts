import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'rooms',
  version: 1,
  api: 2,
  title: 'rooms.title',
  description: 'rooms.description',
  icon: 'addPerson',
  needs: ['server-check'],
  optionalNeeds: ['qr-code'],
  serverFeature: 'rooms',
  linkNames: ['room'],
  group: 'tools',
} satisfies PluginInfo;
