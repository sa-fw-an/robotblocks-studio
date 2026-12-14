import type { DrumHead, ScoreDrum } from '../../score/services';

/** A drum as the score service writes it, for stand-ins of its drum table: on the kit staff unless it sits on the percussion line's B4. Its General MIDI key is the bass drum's; the Live score doesn't use it. */
export function scoreDrumAt(
  instrument: string,
  place: string,
  head: DrumHead = 'normal',
): ScoreDrum {
  const step = place.charAt(0);
  const octave = Number(place.slice(1));
  const staff = place === 'B4' ? 'line' : 'kit';
  const name = instrument.replace('drums.', '');
  const midiKey = 36;
  return { instrument, name, lilypondName: name, step, octave, head, staff, midiKey };
}
