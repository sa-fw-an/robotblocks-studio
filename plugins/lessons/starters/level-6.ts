import type { Starter } from './starter';

// The blocks lesson 6 starts from.
export const LEVEL_6: Starter = {
  stacks: [
    { top: 'b0', x: 760, y: 90 },
    { top: 'b1', x: 140, y: 120 },
    { top: 'b11', x: 420, y: 120 },
    { top: 'b21', x: 760, y: 190 },
    { top: 'b23', x: 760, y: 280 },
    { top: 'b27', x: 760, y: 410 },
    { top: 'b29', x: 760, y: 480 },
  ],
  blocks: {
    b0: { name: 'logic.start' },
    b4: { name: 'music.rhythm', slots: { count: 1, value: '1/2' } },
    b2: { name: 'drums.set-drum', slots: { drum: 'snare' }, inside: { do: 'b4' } },
    b1: { name: 'rhythm-maker.rhythm-maker', inside: { do: 'b2' } },
    b14: { name: 'music.rhythm', slots: { count: 1, value: '1/3' } },
    b12: { name: 'drums.set-drum', slots: { drum: 'kick' }, inside: { do: 'b14' } },
    b11: { name: 'rhythm-maker.rhythm-maker', inside: { do: 'b12' } },
    b21: { name: 'music.on-every-note', slots: { action: 'action' } },
    b25: { name: 'media.image' },
    b23: { name: 'media.costume', slots: { size: 55, picture: { block: 'b25' } } },
    b27: { name: 'turtle.right', slots: { degrees: 90 } },
    b29: { name: 'logic.divide', slots: { left: 360, right: 4 } },
  },
};
