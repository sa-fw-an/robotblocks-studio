import type { Starter } from './starter';

// The blocks lesson 10 starts from.
export const LEVEL_10: Starter = {
  stacks: [
    { top: 'b3w', x: 216, y: 210 },
    { top: 'b0', x: 200, y: 100 },
    { top: 'b6', x: 560, y: 100 },
  ],
  blocks: {
    b3w: { name: 'sensors.when-turtle-clicked', slots: { turtle: 'sol' }, inside: { do: 'b3d' } },
    b3d: { name: 'logic.do', slots: { name: 'sol', inputs: [] } },
    b0: { name: 'logic.start', slots: { name: 'sol' } },
    b15: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
    b9: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'b15' } },
    b6: { name: 'logic.action', slots: { name: 'sol' }, inside: { do: 'b9' } },
  },
};
