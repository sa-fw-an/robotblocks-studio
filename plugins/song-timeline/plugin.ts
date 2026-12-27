import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'song-timeline',
  version: 1,
  api: 2,
  title: 'song-timeline.title',
  description: 'song-timeline.description',
  icon: 'songParts',
  needs: ['tools', 'logic', 'music'],
  optionalNeeds: ['score'],
  group: 'tools',
} satisfies PluginInfo;
