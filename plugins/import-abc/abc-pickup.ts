import { compareFractions, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { SongChange } from '../import-song/services';
import type { TuneHeader } from './abc-header';
import type { AbcVoice } from './abc-voice';

const NO_TIME = makeFraction(0, 1);

// The meter at the start: the voice's own `[M:]` at its first note, else the header's.
function firstBarLength(header: TuneHeader, voice: AbcVoice): Fraction | undefined {
  const own = voice.bars[0]?.changes.find(
    (change) => change.kind === 'meter' && compareFractions(change.at, NO_TIME) === 0,
  );
  if (own?.kind === 'meter') return multiplyFractions(makeFraction(own.beats, 1), own.beatValue);
  if (header.meter === 'none') return undefined;
  return makeFraction(header.meter.beats, header.meter.bottom);
}

/** A pickup at the start when the first voice's first bar ends at a bar line before a bar of its meter is full. */
export function pickupOf(header: TuneHeader, voice: AbcVoice | undefined): SongChange[] {
  const first = voice?.bars[0];
  if (voice === undefined || first === undefined || voice.bars.length < 2) return [];
  const barLength = firstBarLength(header, voice);
  if (barLength === undefined || compareFractions(first.length, NO_TIME) <= 0) return [];
  if (compareFractions(first.length, barLength) >= 0) return [];
  return [{ at: NO_TIME, kind: 'pickup', length: first.length }];
}
