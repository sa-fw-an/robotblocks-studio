import { definePlugin } from '@rbs/plugin-api';
import importMidiBlock from './blocks/import-midi';
import { ImportView } from './tools/import-view';

// A window opens at its smallest size, so this fits the buttons and a table of a few parts.
const MIN_WIDTH = 480;
const MIN_HEIGHT = 360;

export default definePlugin({
  blocks: [importMidiBlock],
  tools: [
    {
      name: 'import',
      title: 'import-midi.title',
      icon: 'upload',
      view: ImportView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
});
