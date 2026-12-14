import { compareFractions, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { SongChange } from '../import-song/services';
import type { PartMusic } from './part-music';

// The bar length of the first meter, in whole notes; undefined when the first measure sets none.
function firstBarLength(parts: readonly PartMusic[]): Fraction | undefined {
  const changes = parts.flatMap((music) => music.measures[0]?.changes ?? []);
  const meter = changes.find((change) => change.kind === 'meter');
  if (meter?.kind !== 'meter') return undefined;
  return multiplyFractions(makeFraction(meter.beats, 1), meter.beatValue);
}

/** A pickup at the start when the first measure is marked `implicit` (not counted) and is shorter than a bar of its meter. */
export function pickupOf(parts: readonly PartMusic[], firstLength: Fraction): SongChange[] {
  const isImplicit = parts.some(
    (music) => music.part.measures[0]?.getAttribute('implicit') === 'yes',
  );
  const barLength = firstBarLength(parts);
  if (!isImplicit || compareFractions(firstLength, makeFraction(0, 1)) <= 0) return [];
  if (barLength !== undefined && compareFractions(firstLength, barLength) >= 0) return [];
  return [{ at: makeFraction(0, 1), kind: 'pickup', length: firstLength }];
}
