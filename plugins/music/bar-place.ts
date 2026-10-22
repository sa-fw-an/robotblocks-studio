import { addFractions, divideFractions, makeFraction, subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { Meter } from './memory';

// Beats and bars count from the end of the pickup; a place inside the pickup is in "bar 0" (07 §7).
function beatsAfterPickup(place: Fraction, pickup: Fraction, meter: Meter): Fraction | null {
  const afterPickup = subtractFractions(place, pickup);
  if (afterPickup.top < 0) return null;
  return divideFractions(afterPickup, meter.beatValue);
}

function barsBefore(beats: Fraction, meter: Meter): number {
  return Math.floor(beats.top / (beats.bottom * meter.beatsPerBar));
}

/** The beat of the bar at a place in the music, from 1, kept exact like v3's, so halfway through beat 2 is 5/2. 0 while the pickup plays. */
export function beatOfBar(place: Fraction, pickup: Fraction, meter: Meter): Fraction {
  const beats = beatsAfterPickup(place, pickup, meter);
  if (beats === null) return makeFraction(0, 1);
  const beatsInEarlierBars = makeFraction(barsBefore(beats, meter) * meter.beatsPerBar, 1);
  return addFractions(subtractFractions(beats, beatsInEarlierBars), makeFraction(1, 1));
}

/** The bar at a place in the music, from 1, or 0 while the pickup plays, as in v3. */
export function barAt(place: Fraction, pickup: Fraction, meter: Meter): number {
  const beats = beatsAfterPickup(place, pickup, meter);
  if (beats === null) return 0;
  return barsBefore(beats, meter) + 1;
}
