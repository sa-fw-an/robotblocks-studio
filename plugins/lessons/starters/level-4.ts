import type { Starter } from './starter';

// The blocks lesson 4 starts from.
export const LEVEL_4: Starter = {
  stacks: [
    { top: 'b0', x: 810, y: 102 },
    { top: 'b9', x: 176, y: 169 },
    { top: 'b41', x: 223, y: 491 },
  ],
  blocks: {
    b22: { name: 'drums.play-drum', slots: { drum: 'kick' } },
    b17: { name: 'music.note', slots: { value: '1/8' }, inside: { do: 'b22' }, next: 'b24' },
    b29: { name: 'drums.play-drum', slots: { drum: 'tom' } },
    b24: { name: 'music.note', slots: { value: '1/8' }, inside: { do: 'b29' }, next: 'b31' },
    b36: { name: 'drums.play-drum', slots: { drum: 'snare' } },
    b31: { name: 'music.note', slots: { value: '1/8' }, inside: { do: 'b36' } },
    b0: { name: 'logic.start', inside: { do: 'b17' } },
    b7: { name: 'drums.play-drum', slots: { drum: 'ride-bell' }, next: 'b3' },
    b3: { name: 'drums.play-drum', slots: { drum: 'snare' }, next: 'b1' },
    b1: { name: 'drums.play-drum', slots: { drum: 'tom' }, next: 'b5' },
    b5: { name: 'drums.play-drum', slots: { drum: 'kick' }, next: 'b10' },
    b10: { name: 'music.rhythm', slots: { count: 8, value: '1/8' } },
    b9: { name: 'phrase-maker.phrase-maker', inside: { do: 'b7' } },
    b41: { name: 'music.rhythm', slots: { count: 2, value: '1/16' } },
  },
};
