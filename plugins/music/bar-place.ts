import { divideFractions, subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { Meter } from './memory';

// Beats and bars count from the end of the pickup; a place inside the pickup is in "bar 0" (07 §7).
function wholeBeatsAfterPickup(place: Fraction, pickup: Fraction, meter: Meter): number | null {
  const afterPickup = subtractFractions(place, pickup);
  if (afterPickup.top < 0) return null;
  const beats = divideFractions(afterPickup, meter.beatValue);
  return Math.floor(beats.top / beats.bottom);
}

/** The beat of the bar at a place in the music, from 1, or 0 while the pickup plays, as in v3. */
export function beatOfBar(place: Fraction, pickup: Fraction, meter: Meter): number {
  const beats = wholeBeatsAfterPickup(place, pickup, meter);
  if (beats === null) return 0;
  return (beats % meter.beatsPerBar) + 1;
}

/** The bar at a place in the music, from 1, or 0 while the pickup plays, as in v3. */
export function barAt(place: Fraction, pickup: Fraction, meter: Meter): number {
  const beats = wholeBeatsAfterPickup(place, pickup, meter);
  if (beats === null) return 0;
  return Math.floor(beats / meter.beatsPerBar) + 1;
}
