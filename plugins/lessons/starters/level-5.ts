import type { Starter } from './starter';

// The blocks lesson 5 starts from.
export const LEVEL_5: Starter = {
  stacks: [
    { top: 'b0', x: 271, y: 99 },
    { top: 'b1', x: 441, y: 38 },
    { top: 'b3', x: 810, y: 45 },
    { top: 'b5', x: 622, y: 114 },
  ],
  blocks: {
    b0: { name: 'logic.start' },
    b1: { name: 'logic.repeat', slots: { times: 4 } },
    b3: { name: 'turtle.forward', slots: { steps: 100 } },
    b5: { name: 'turtle.right', slots: { degrees: 90 } },
  },
};
