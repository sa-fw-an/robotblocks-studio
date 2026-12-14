import type { CodeShapes } from '../code-shape';

/** How the music and drums plugins' blocks are written as code. */
export const MUSIC_SHAPES: CodeShapes = {
  'music.note': {
    method: 'playNote',
    form: 'call',
    slots: [{ name: 'value', default: '1/4' }],
    mouths: ['do'],
  },
  'music.pitch': {
    method: 'playPitch',
    form: 'call',
    slots: [{ name: 'pitch', default: { name: 'sol', octave: 4 } }],
    mouths: [],
  },
  'music.rest': { method: 'rest', form: 'call', slots: [], mouths: [] },
  'music.set-instrument': {
    method: 'setInstrument',
    form: 'call',
    slots: [{ name: 'instrument', default: 'sound.electronic-synth' }],
    mouths: ['do'],
  },
  'music.set-tempo': {
    method: 'setTempo',
    form: 'call',
    slots: [
      { name: 'bpm', default: 90 },
      { name: 'beat-value', default: '1/4' },
    ],
    mouths: [],
  },
  'drums.play-drum': {
    method: 'playDrum',
    form: 'call',
    slots: [{ name: 'drum', default: 'kick' }],
    mouths: [],
  },
};
