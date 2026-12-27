import { defineBlock } from '@rbs/plugin-api';
import { ANY_DRUM, DRUM_TRIGGER, hasDrum } from '../hear-notes';

export default defineBlock({
  name: 'when-drum-plays',
  palette: 'dance',
  shape: 'start',
  // The turtle takes a step and turns on each drum.
  example: {
    name: 'dance.when-drum-plays',
    inside: {
      do: [
        { name: 'turtle.forward', slots: { steps: 50 } },
        { name: 'turtle.right', slots: { degrees: 60 } },
      ],
    },
  },
  slots: {
    drum: {
      type: 'dropdown',
      default: ANY_DRUM,
      options: [ANY_DRUM, 'kick', 'snare', 'clap', 'hi-hat', 'tom', 'bell'],
    },
  },
  trigger: { on: DRUM_TRIGGER, matches: ({ drum }, data) => hasDrum(data, drum) },
});
