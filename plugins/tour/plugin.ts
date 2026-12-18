import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'tour',
  version: 1,
  api: 2,
  title: 'tour.title',
  description: 'tour.description',
  icon: 'compass',
  needs: [],
  // The turtle's slide shows the turtle plugin's own picture, on the stage's own background.
  optionalNeeds: ['turtle', 'stage'],
  group: 'app',
} satisfies PluginInfo;
