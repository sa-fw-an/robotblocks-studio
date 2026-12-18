import { definePlugin } from '@rbs/plugin-api';
import liveScoreBlock from './blocks/live-score';
import { startScoreKeeper } from './score-keeper';
import { LiveScoreView } from './tools/live-score-view';

// Wide enough for every toolbar control in one row, and a few seconds of music beside the staff names
//; tall enough for the toolbar, one staff at the default size, its room below and the status line.
const MIN_WIDTH = 540;
const MIN_HEIGHT = 340;

export default definePlugin({
  blocks: [liveScoreBlock],
  tools: [
    {
      name: 'score',
      title: 'live-score.title',
      icon: 'scoreFile',
      description: 'live-score.toolLine',
      group: 'tools.check',
      color: 'music.rhythm',
      view: LiveScoreView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  start(api) {
    startScoreKeeper(api);
  },
});
