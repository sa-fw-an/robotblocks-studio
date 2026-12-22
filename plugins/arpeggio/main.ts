import { definePlugin } from '@rbs/plugin-api';
import arpeggioBlock from './blocks/arpeggio';
import { ArpeggioView } from './arpeggio-view';

export default definePlugin({
  blocks: [arpeggioBlock],
  templates: [
    // The palette's arpeggio: 4 steps, a 1/16 note of do 4 inside.
    {
      name: 'arpeggio',
      palette: 'tools.tools',
      block: {
        name: 'arpeggio.arpeggio',
        inside: {
          do: [
            {
              name: 'music.note',
              slots: { value: '1/16' },
              inside: {
                do: [{ name: 'music.pitch', slots: { pitch: { name: 'do', octave: 4 } } }],
              },
            },
          ],
        },
      },
      insteadOf: 'arpeggio.arpeggio',
    },
  ],
  tools: [
    {
      name: 'arpeggio',
      title: 'arpeggio.title',
      description: 'arpeggio.toolDescription',
      group: 'tools.make',
      color: 'music.pitch',
      icon: 'rolledChord',
      view: ArpeggioView,
      minWidth: 400,
      minHeight: 560,
    },
  ],
});
