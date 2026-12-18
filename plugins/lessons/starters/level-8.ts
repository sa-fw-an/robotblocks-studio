import type { Starter } from './starter';

// The blocks lesson 8 starts from.
export const LEVEL_8: Starter = {
  stacks: [
    { top: 'b0', x: 180, y: 110 },
    { top: 'b1', x: 497, y: 113 },
    { top: 'b32', x: 180, y: 260 },
    { top: 'b34', x: 180, y: 320 },
    { top: 'b36', x: 180, y: 380 },
  ],
  blocks: {
    b0: { name: 'logic.start' },
    b2: { name: 'music.pitch', slots: { pitch: { name: 'la', octave: 4 } }, next: 'b5' },
    b5: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } }, next: 'b8' },
    b8: { name: 'music.pitch', slots: { pitch: { name: 'fa', octave: 4 } }, next: 'b11' },
    b11: { name: 'music.pitch', slots: { pitch: { name: 'mi', octave: 4 } }, next: 'b14' },
    b14: { name: 'music.pitch', slots: { pitch: { name: 're', octave: 4 } }, next: 'b17' },
    b17: { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 4 } }, next: 'b20' },
    b20: { name: 'music.rhythm', slots: { count: 6, value: '1/4' }, next: 'b26' },
    b26: { name: 'music.rhythm', slots: { count: 1, value: '1/2' } },
    b1: { name: 'phrase-maker.phrase-maker', inside: { do: 'b2' } },
    b32: { name: 'turtle.forward', slots: { steps: 60 } },
    b34: { name: 'turtle.right', slots: { degrees: 144 } },
    b36: { name: 'music.transpose', slots: { semitones: 2 } },
  },
};
