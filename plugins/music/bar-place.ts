import {
  addFractions,
  compareFractions,
  divideFractions,
  makeFraction,
  multiplyFractions,
  nearestFraction,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { Meter, MeterStart, MusicThreadMemory } from './memory';

/** The parts of a thread's memory that say where its beats and bars count from. */
type CountedFrom = Pick<MusicThreadMemory, 'pickup' | 'meterStart'>;

/** Where a thread's beats and bars count from now: its latest meter change, or else the end of the pickup. */
export function countStartOf({ pickup, meterStart }: CountedFrom): MeterStart {
  if (meterStart !== null && compareFractions(meterStart.place, pickup) > 0) return meterStart;
  return { place: pickup, barsBefore: 0, beatsBefore: 0 };
}

// Null for a place before the count starts, which is inside the pickup.
function beatsSince(start: MeterStart, place: Fraction, meter: Meter): Fraction | null {
  const sinceStart = subtractFractions(place, start.place);
  if (sinceStart.top < 0) return null;
  return divideFractions(sinceStart, meter.beatValue);
}

function fullBarsIn(beats: Fraction, meter: Meter): number {
  return Math.floor(beats.top / (beats.bottom * meter.beatsPerBar));
}

/** The beat of the bar at a place in the music, from 1, kept exact, so halfway through beat 2 is 5/2. 0 while the pickup plays. */
export function beatOfBar(place: Fraction, start: MeterStart, meter: Meter): Fraction {
  const beats = beatsSince(start, place, meter);
  if (beats === null) return makeFraction(0, 1);
  // A saved meter may have a part of a beat, like 2.5 beats.
  const beatsPerBar = nearestFraction(meter.beatsPerBar);
  const fullBars = makeFraction(fullBarsIn(beats, meter), 1);
  const beatsInEarlierBars = multiplyFractions(fullBars, beatsPerBar);
  return addFractions(subtractFractions(beats, beatsInEarlierBars), makeFraction(1, 1));
}

/** The bar at a place in the music, from 1, or 0 while the pickup plays. */
export function barAt(place: Fraction, start: MeterStart, meter: Meter): number {
  const beats = beatsSince(start, place, meter);
  if (beats === null) return 0;
  return start.barsBefore + fullBarsIn(beats, meter) + 1;
}

/** Where counting starts after a meter change at `place`: a new bar. `meter` is the one before it. Null in the pickup, whose end is still the start. */
export function meterStartAt(
  place: Fraction,
  counted: CountedFrom,
  meter: Meter,
): MeterStart | null {
  if (compareFractions(place, counted.pickup) <= 0) return null;
  const start = countStartOf(counted);
  const beats = divideFractions(subtractFractions(place, start.place), meter.beatValue);
  // Rounded up, as a bar or a beat cut short still counts as one.
  return {
    place,
    barsBefore: start.barsBefore + Math.ceil(beats.top / (beats.bottom * meter.beatsPerBar)),
    beatsBefore: start.beatsBefore + Math.ceil(beats.top / beats.bottom),
  };
}
