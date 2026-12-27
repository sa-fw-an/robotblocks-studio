import { defineBlock } from '@rbs/plugin-api';
import { letOthersPlay } from '../catch-up';
import memory from '../memory';
import { heightOf } from '../sound-levels';

export default defineBlock({
  name: 'note-height',
  palette: 'dance',
  shape: 'value',
  gives: 'number',
  // Each note turns the turtle, further for a higher one.
  example: {
    name: 'dance.when-note-plays',
    inside: {
      do: [
        { name: 'turtle.right', plugged: { degrees: { name: 'dance.note-height' } } },
        { name: 'turtle.forward', slots: { steps: 50 } },
      ],
    },
  },
  *run(ctx) {
    yield* letOthersPlay(ctx);
    const { lastPitch } = ctx.sharedMemory(memory);
    return lastPitch === null ? 0 : heightOf(lastPitch.hertz);
  },
});
