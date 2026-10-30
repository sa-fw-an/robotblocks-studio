import { definePlugin } from '@rbs/plugin-api';
import phraseMakerBlock from './blocks/phrase-maker';
import { tellProjectChanged } from './project-changes';
import { PhraseMakerView } from './tools/phrase-maker-view';

// The window is wide enough for the toolbar and a few columns; the grid scrolls inside it (09 §6.2).
const MIN_WIDTH = 560;
const MIN_HEIGHT = 480;

export default definePlugin({
  blocks: [phraseMakerBlock],
  tools: [
    {
      name: 'grid',
      title: 'phrase-maker.title',
      icon: 'grid',
      view: PhraseMakerView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  start(api) {
    api.messages.on('program.changed', tellProjectChanged);
  },
});
