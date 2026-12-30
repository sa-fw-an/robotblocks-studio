import { definePlugin } from '@rbs/plugin-api';
import playAlongBlock from './blocks/play-along';
import { PlayAlongView } from './tools/play-along-view';

// Wide enough for the choices in two rows, and tall enough to see notes coming and press the keys.
const MIN_WIDTH = 420;
const MIN_HEIGHT = 520;

export default definePlugin({
  privacy: 'play-along.privacy',
  blocks: [playAlongBlock],
  tools: [
    {
      name: 'play-along',
      title: 'play-along.title',
      icon: 'fallingBars',
      description: 'play-along.toolLine',
      group: 'tools.make',
      color: 'music.pitch',
      view: PlayAlongView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
});
