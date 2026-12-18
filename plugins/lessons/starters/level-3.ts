import type { Starter } from './starter';

// The blocks lesson 3 starts from.
export const LEVEL_3: Starter = {
  stacks: [
    { top: 'b0', x: 796, y: 100 },
    { top: 'b31', x: 402, y: 217 },
  ],
  blocks: {
    b9: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
    b4: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'b9' }, next: 'b13' },
    b18: { name: 'music.pitch', slots: { pitch: { name: 'mi', octave: 4 } } },
    b13: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'b18' }, next: 'b22' },
    b27: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
    b22: { name: 'music.note', slots: { value: '1/2' }, inside: { do: 'b27' } },
    b1: {
      name: 'music.set-instrument',
      slots: { instrument: 'sound.guitar' },
      inside: { do: 'b4' },
    },
    b0: { name: 'logic.start', inside: { do: 'b1' } },
    b34: { name: 'music.rhythm', slots: { count: 1, value: 1 } },
    b32: { name: 'drums.set-drum', slots: { drum: 'snare' }, inside: { do: 'b34' } },
    b31: { name: 'rhythm-maker.rhythm-maker', inside: { do: 'b32' } },
  },
};
