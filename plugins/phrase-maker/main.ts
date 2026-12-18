import { definePlugin } from '@rbs/plugin-api';
import phraseMakerBlock from './blocks/phrase-maker';
import { scaleTemplates } from './templates';
import { PhraseMakerView } from './tools/phrase-maker-view';

// The window is wide enough for the action bar and a few columns, and tall enough for the starting grid of six rows.
const MIN_WIDTH = 560;
const MIN_HEIGHT = 520;

export default definePlugin({
  blocks: [phraseMakerBlock],
  templates: scaleTemplates,
  tools: [
    {
      name: 'grid',
      title: 'phrase-maker.title',
      description: 'phrase-maker.toolDescription',
      group: 'tools.make',
      color: 'music.pitch',
      icon: 'grid',
      view: PhraseMakerView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
});
