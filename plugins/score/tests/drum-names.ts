import type { DrumsNamesService } from '../../drums/services';
import { scoreDrum } from '../score-drum';

// A plugin's tests may not import another plugin, so this stands in for `drums.names`: a snare and a made-up frog.
export const drumNames: DrumsNamesService = {
  nameOf: (instrument) => instrument.replace('drums.', ''),
  kindOf: () => undefined,
  listWritten: () => [
    {
      instrument: 'drums.snare',
      place: { step: 'C', octave: 5, head: 'normal', lilypondName: 'snare', reads: 'any-head' },
      midi: { writes: 38, reads: [38, 37] },
    },
    {
      instrument: 'drums.frog',
      place: { step: 'D', octave: 6, head: 'x', lilypondName: 'cabasa', reads: 'any-head' },
      midi: { writes: 38, reads: [90] },
    },
  ],
};

export const writeDrum = (instrument: string) => scoreDrum(instrument, drumNames);
