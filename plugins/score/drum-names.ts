import type { ScoreDrum } from './services';

// Each drum's short name in sheet music, as v3 writes it (v3 synthutils.js DRUMNAMES). Others are written as a hi-hat, as in v3.
const SHORT_NAMES: Record<string, string> = {
  'drums.kick': 'bd',
  'drums.snare': 'sn',
  'drums.tom': 'tomml',
  'drums.floor-tom': 'tomfl',
  'drums.bass-drum': 'bd',
  'drums.ride-bell': 'rb',
  'drums.cow-bell': 'cb',
  'drums.triangle-bell': 'tri',
  'drums.finger-cymbals': 'cymca',
  'drums.chime': 'cymca',
  'drums.gong': 'cymca',
  'drums.clang': 'cymca',
  'drums.crash': 'cymca',
  'drums.clap': 'hc',
  'drums.slap': 'vibs',
};
const OTHER_DRUM = 'hh';

// The line each short name sits on in a drum staff, as most drum music places them.
const STAFF_PLACES: Record<string, { step: string; octave: number }> = {
  bd: { step: 'F', octave: 4 },
  tomfl: { step: 'A', octave: 4 },
  vibs: { step: 'B', octave: 4 },
  sn: { step: 'C', octave: 5 },
  tomml: { step: 'D', octave: 5 },
  cb: { step: 'E', octave: 5 },
  rb: { step: 'F', octave: 5 },
  hh: { step: 'G', octave: 5 },
  tri: { step: 'A', octave: 5 },
  cymca: { step: 'A', octave: 5 },
  hc: { step: 'E', octave: 4 },
};

/** How sheet music writes a drum, by its instrument's full name, like `drums.snare`. */
export function scoreDrum(instrument: string): ScoreDrum {
  const shortName = SHORT_NAMES[instrument] ?? OTHER_DRUM;
  const place = STAFF_PLACES[shortName] ?? { step: 'G', octave: 5 };
  return { shortName, ...place };
}
