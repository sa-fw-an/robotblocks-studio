import { definePlugin } from '@rbs/plugin-api';
import rhythmMakerBlock from './blocks/rhythm-maker';
import { RhythmMakerView } from './tools/rhythm-maker-view';

// Wide enough for a whole-note ruler beside its drum's name; longer rulers scroll (09 §6.2).
const MIN_WIDTH = 680;
const MIN_HEIGHT = 360;

export default definePlugin({
  blocks: [rhythmMakerBlock],
  tools: [
    {
      name: 'ruler',
      title: 'rhythm-maker.title',
      icon: 'ruler',
      view: RhythmMakerView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
});
