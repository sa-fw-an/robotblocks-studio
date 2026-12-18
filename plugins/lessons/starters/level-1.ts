import type { Starter } from './starter';

// The blocks lesson 1 starts from.
export const LEVEL_1: Starter = {
  stacks: [
    { top: 'b0', x: 229, y: 111 },
    { top: 'b1', x: 611, y: 94 },
    { top: 'b4', x: 1049, y: 106 },
    { top: 'b56', x: 279, y: 350 },
    { top: 'b58', x: 420, y: 123 },
    { top: 'b59', x: 405, y: 172 },
    { top: 'b60', x: 397, y: 239 },
    { top: 'b61', x: 250, y: 455 },
  ],
  blocks: {
    b0: { name: 'logic.start' },
    b12: { name: 'music.pitch', slots: { pitch: { name: 'ti', octave: 4 } } },
    b7: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'b12' }, next: 'b16' },
    b21: { name: 'music.pitch', slots: { pitch: { name: 'la', octave: 4 } } },
    b16: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'b21' }, next: 'b25' },
    b30: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
    b25: { name: 'music.note', slots: { value: '1/2' }, inside: { do: 'b30' } },
    b1: { name: 'logic.action', slots: { name: 'A' }, inside: { do: 'b7' } },
    b41: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
    b36: { name: 'music.note', slots: { value: '1/8' }, inside: { do: 'b41' } },
    b34: { name: 'logic.repeat', slots: { times: 4 }, inside: { do: 'b36' }, next: 'b45' },
    b52: { name: 'music.pitch', slots: { pitch: { name: 'la', octave: 4 } } },
    b47: { name: 'music.note', slots: { value: '1/8' }, inside: { do: 'b52' } },
    b45: { name: 'logic.repeat', slots: { times: 4 }, inside: { do: 'b47' } },
    b4: { name: 'logic.action', slots: { name: 'B' }, inside: { do: 'b34' } },
    b56: { name: 'logic.repeat', slots: { times: 2 } },
    b58: { name: 'logic.do', slots: { name: 'B' } },
    b59: { name: 'logic.do', slots: { name: 'A' } },
    b60: { name: 'logic.do', slots: { name: 'A' } },
    b61: { name: 'music.transpose', slots: { semitones: 1 } },
  },
};
