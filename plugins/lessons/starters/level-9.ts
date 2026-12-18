import type { Starter } from './starter';

// The blocks lesson 9 starts from.
export const LEVEL_9: Starter = {
  stacks: [{ top: 'b0', x: 220, y: 100 }],
  blocks: {
    b8: { name: 'drums.play-drum', slots: { drum: 'snare' } },
    b2: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'b8' } },
    b1: { name: 'logic.forever', inside: { do: 'b2' } },
    b0: { name: 'logic.start', inside: { do: 'b1' } },
  },
};
