import { definePlugin } from '@rbs/plugin-api';
import liveScoreBlock from './blocks/live-score';
import { startScoreKeeper } from './score-keeper';
import { LiveScoreView } from './tools/live-score-view';

// Wide enough for a few seconds of music beside the staff names (09 §6.2).
const MIN_WIDTH = 480;
const MIN_HEIGHT = 280;

export default definePlugin({
  blocks: [liveScoreBlock],
  tools: [
    {
      name: 'score',
      title: 'live-score.title',
      icon: 'scoreFile',
      view: LiveScoreView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  start(api) {
    startScoreKeeper(api);
  },
});
