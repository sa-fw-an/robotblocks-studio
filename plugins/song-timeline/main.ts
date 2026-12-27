import { definePlugin } from '@rbs/plugin-api';
import { TimelineView } from './tools/timeline-view';

// Wide enough for a few parts, and tall enough for two rows and the chosen part's buttons.
const MIN_WIDTH = 520;
const MIN_HEIGHT = 400;

export default definePlugin({
  tools: [
    {
      name: 'timeline',
      title: 'song-timeline.title',
      icon: 'songParts',
      description: 'song-timeline.toolLine',
      group: 'tools.make',
      color: 'logic.action',
      view: TimelineView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
});
