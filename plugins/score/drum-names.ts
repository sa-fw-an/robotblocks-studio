import { midiDrumKey } from './midi-drum-keys';
import type { DrumHead, ScoreDrum } from './services';

/** Where a kit sound sits on the drum kit staff, its head, and its LilyPond drum name. */
type KitPlace = { step: string; octave: number; head: DrumHead; lilypondName: string };

// The standard drum key (the Percussive Arts Society's, as Gould's "Behind Bars" gives it): drums
// round, cymbals and hi-hat ×, ride bell and splash a diamond, cowbell a triangle.
const KIT_PLACES: Record<string, KitPlace> = {
  'drums.pedal-hi-hat': { step: 'D', octave: 4, head: 'x', lilypondName: 'pedalhihat' },
  'drums.kick': { step: 'F', octave: 4, head: 'normal', lilypondName: 'bassdrum' },
  'drums.heavy-kick': { step: 'F', octave: 4, head: 'normal', lilypondName: 'acousticbassdrum' },
  'drums.bass-drum': { step: 'F', octave: 4, head: 'normal', lilypondName: 'acousticbassdrum' },
  'drums.floor-tom': { step: 'A', octave: 4, head: 'normal', lilypondName: 'lowfloortom' },
  'drums.low-tom': { step: 'B', octave: 4, head: 'normal', lilypondName: 'lowtom' },
  'drums.snare': { step: 'C', octave: 5, head: 'normal', lilypondName: 'snare' },
  'drums.hard-snare': { step: 'C', octave: 5, head: 'normal', lilypondName: 'electricsnare' },
  'drums.soft-snare': { step: 'C', octave: 5, head: 'normal', lilypondName: 'acousticsnare' },
  'drums.snare-roll': { step: 'C', octave: 5, head: 'normal', lilypondName: 'acousticsnare' },
  'drums.clap': { step: 'C', octave: 5, head: 'x', lilypondName: 'handclap' },
  'drums.tom': { step: 'D', octave: 5, head: 'normal', lilypondName: 'lowmidtom' },
  'drums.mid-tom': { step: 'D', octave: 5, head: 'normal', lilypondName: 'lowmidtom' },
  // The high tom shares the top space with the cowbell. MusicXML and LilyPond tell them apart by
  // the head; ABC has no heads, so there both read back as the cowbell.
  'drums.high-tom': { step: 'E', octave: 5, head: 'normal', lilypondName: 'hightom' },
  'drums.cow-bell': { step: 'E', octave: 5, head: 'triangle', lilypondName: 'cowbell' },
  'drums.high-cow-bell': { step: 'E', octave: 5, head: 'triangle', lilypondName: 'cowbell' },
  'drums.ride-bell': { step: 'F', octave: 5, head: 'diamond', lilypondName: 'ridebell' },
  'drums.hi-hat': { step: 'G', octave: 5, head: 'x', lilypondName: 'hihat' },
  'drums.closed-hi-hat': { step: 'G', octave: 5, head: 'x', lilypondName: 'closedhihat' },
  'drums.open-hi-hat': { step: 'G', octave: 5, head: 'x', lilypondName: 'openhihat' },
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
    midiKey: midiDrumKey(instrument),
  };
}
