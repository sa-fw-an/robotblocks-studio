import { defineBlock } from '@rbs/plugin-api';
import { letOthersPlay } from '../catch-up';
import memory from '../memory';
import { loudnessAt } from '../sound-levels';

export default defineBlock({
  name: 'music-loudness',
  palette: 'dance',
  shape: 'value',
  gives: 'number',
  // Each note draws a line that gets thinner as the note fades.
  example: {
    name: 'dance.when-note-plays',
    inside: {
      do: [
        {
          name: 'logic.repeat',
          slots: { times: 10 },
          inside: {
            do: [
              {
                name: 'turtle.set-pen-size',
                plugged: { size: { name: 'dance.music-loudness' } },
              },
              { name: 'turtle.forward', slots: { steps: 10 } },
              { name: 'logic.wait', slots: { seconds: 0.05 } },
            ],
          },
        },
      ],
    },
  },
  *run(ctx) {
    yield* letOthersPlay(ctx);
    return loudnessAt(ctx.sharedMemory(memory).sounds, ctx.now());
  },
});
