import { defineBlock } from '@rbs/plugin-api';
import { NOTE_TRIGGER } from '../hear-notes';

export default defineBlock({
  name: 'when-note-plays',
  palette: 'dance',
  shape: 'start',
  // Each note draws a line in a color of its own.
  example: {
    name: 'dance.when-note-plays',
    inside: {
      do: [
        { name: 'turtle.set-hue', plugged: { hue: { name: 'dance.note-height' } } },
        { name: 'turtle.forward', slots: { steps: 50 } },
        { name: 'turtle.right', slots: { degrees: 30 } },
      ],
    },
  },
  trigger: { on: NOTE_TRIGGER },
});
