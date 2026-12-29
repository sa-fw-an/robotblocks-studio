import type { DrumsNamesService, KitPlace } from '../drums/services';
import { midiDrumKey } from './general-midi';
import type { ScoreDrum } from './services';

// A sound outside the drum kit goes on the one-line percussion staff, on its line (the middle line of a
// five-line staff), named in words. LilyPond has no drum names for most of them, so they share one.
const LINE_PLACE: KitPlace = { step: 'B', octave: 4, head: 'normal', lilypondName: 'hiwoodblock' };

/** Gives how sheet music writes a sound, by its full instrument name, like `drums.snare`. */
export type WriteDrum = (instrument: string) => ScoreDrum;

/** How sheet music writes a sound. `names` is what the drums plugin says of its sounds, or undefined while it is off. */
export function scoreDrum(instrument: string, names: DrumsNamesService | undefined): ScoreDrum {
  const drums = names?.listWritten() ?? [];
  const kitPlace = drums.find((drum) => drum.instrument === instrument)?.place;
  const { step, octave, head, lilypondName } = kitPlace ?? LINE_PLACE;
  return {
    instrument,
    name: names?.nameOf(instrument) ?? instrument,
    lilypondName,
    step,
    octave,
    head,
    staff: kitPlace === undefined ? 'line' : 'kit',
    midiKey: midiDrumKey(drums, instrument),
  };
}
