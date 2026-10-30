import { definePlugin } from '@rbs/plugin-api';
import rhythmMakerBlock from './blocks/rhythm-maker';
import { RhythmMakerView } from './tools/rhythm-maker-view';

// Wide enough for a whole-note ruler beside its drum's name; longer rulers scroll (09 §6.2).
// Tall enough for the circle view's rings under the buttons.
const MIN_WIDTH = 680;
const MIN_HEIGHT = 480;

export default definePlugin({
  blocks: [rhythmMakerBlock],
  templates: [
    // v3's rhythm maker macro (WidgetBlocks.js `rhythmruler2`): a snare drum ruler and a kick drum ruler.
    {
      name: 'rhythm-maker',
      palette: 'tools.tools',
      block: {
        name: 'rhythm-maker.rhythm-maker',
        inside: {
          do: [
            {
              name: 'drums.set-drum',
              slots: { drum: 'snare' },
              inside: { do: [{ name: 'music.rhythm', slots: { count: 1, value: '1' } }] },
            },
            {
              name: 'drums.set-drum',
              slots: { drum: 'kick' },
              inside: { do: [{ name: 'music.rhythm', slots: { count: 1, value: '1' } }] },
            },
          ],
        },
      },
      insteadOf: 'rhythm-maker.rhythm-maker',
    },
  ],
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
