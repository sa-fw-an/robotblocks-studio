import type { DrumHead, ScoreDrum } from './services';

/** Where a kit sound sits on the drum kit staff, its head, and its LilyPond drum name. */
type KitPlace = { step: string; octave: number; head: DrumHead; lilypondName: string };

// The standard drum key (the Percussive Arts Society's, as Gould's "Behind Bars" gives it): drums
// round, cymbals and hi-hat ×, ride bell and splash a diamond, cowbell a triangle (11 §6.4).
const KIT_PLACES: Record<string, KitPlace> = {
  'drums.kick': { step: 'F', octave: 4, head: 'normal', lilypondName: 'bassdrum' },
  'drums.bass-drum': { step: 'F', octave: 4, head: 'normal', lilypondName: 'acousticbassdrum' },
  'drums.floor-tom': { step: 'A', octave: 4, head: 'normal', lilypondName: 'lowfloortom' },
  'drums.snare': { step: 'C', octave: 5, head: 'normal', lilypondName: 'snare' },
  'drums.clap': { step: 'C', octave: 5, head: 'x', lilypondName: 'handclap' },
  // A kit with one rack tom: the tom on the fourth line, so the cowbell has the top space.
  'drums.tom': { step: 'D', octave: 5, head: 'normal', lilypondName: 'lowmidtom' },
  'drums.cow-bell': { step: 'E', octave: 5, head: 'triangle', lilypondName: 'cowbell' },
  'drums.ride-bell': { step: 'F', octave: 5, head: 'diamond', lilypondName: 'ridebell' },
  'drums.hi-hat': { step: 'G', octave: 5, head: 'x', lilypondName: 'hihat' },
  'drums.crash': { step: 'A', octave: 5, head: 'x', lilypondName: 'crashcymbal' },
  'drums.splash': { step: 'B', octave: 5, head: 'diamond', lilypondName: 'splashcymbal' },
};

// Every other sound goes on the one-line percussion staff, on its line (the middle line of a
// five-line staff), named in words. LilyPond has no drum names for most of them, so they share one.
const LINE_PLACE: KitPlace = { step: 'B', octave: 4, head: 'normal', lilypondName: 'hiwoodblock' };

/** How sheet music writes a sound of the drums plugin, by its full instrument name, like `drums.snare`. `nameOf` gives its words. */
export function scoreDrum(instrument: string, nameOf: (instrument: string) => string): ScoreDrum {
  const kitPlace = KIT_PLACES[instrument];
  const place = kitPlace ?? LINE_PLACE;
  return {
    instrument,
    name: nameOf(instrument),
    ...place,
    staff: kitPlace === undefined ? 'line' : 'kit',
  };
}
