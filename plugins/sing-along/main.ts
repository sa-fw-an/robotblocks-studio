import { definePlugin } from '@rbs/plugin-api';
import { startSungRun } from './sung-run';
import { SingAlongView } from './tools/sing-along-view';

// Wide enough for a line of a song in large letters, tall enough for three lines and the buttons.
const MIN_WIDTH = 480;
const MIN_HEIGHT = 380;

export default definePlugin({
  tools: [
    {
      name: 'words',
      title: 'sing-along.title',
      icon: 'lyrics',
      description: 'sing-along.toolLine',
      group: 'tools.check',
      color: 'music.pitch',
      view: SingAlongView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  start(api) {
    startSungRun(api);
  },
});
