import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { makeMeter } from './meter-model';
import type { ToolMeter } from './meter-model';

function partsToSave({ beats, beatValue, strongBeats }: ToolMeter): PlainValue {
  return {
    beats,
    beatValue: { top: beatValue.top, bottom: beatValue.bottom },
    strongBeats: [...strongBeats],
  };
}

/** The meter as the project keeps it, with the meter the blocks gave and the ids of the blocks the tool made. */
export function meterToSave(
  meter: ToolMeter,
  setup: ToolMeter,
  made: PlainValue | undefined,
): PlainValue {
  return { meter: partsToSave(meter), setup: partsToSave(setup), made: made ?? [] };
}

/** The ids of the blocks the tool made, as kept: the `tools` service checks them. */
export function madeBlocksOf(kept: PlainValue | undefined): PlainValue | undefined {
  return isPlainObject(kept) ? kept.made : undefined;
}

// Kept work comes from a project file, so each part is checked before it is used.
function readMeter(kept: PlainValue | undefined): ToolMeter | undefined {
  if (!isPlainObject(kept) || typeof kept.beats !== 'number') return undefined;
  const { beats, beatValue, strongBeats } = kept;
  if (!isPlainObject(beatValue) || !isList(strongBeats)) return undefined;
  const { top, bottom } = beatValue;
  if (typeof top !== 'number' || typeof bottom !== 'number') return undefined;
  const meter = makeMeter(beats, { top, bottom });
  const isBeat = (beat: PlainValue): beat is number =>
    typeof beat === 'number' && Number.isInteger(beat) && beat >= 1 && beat <= meter.beats;
  return { ...meter, strongBeats: strongBeats.filter(isBeat) };
}

function isSameMeter(first: ToolMeter, second: ToolMeter): boolean {
  return JSON.stringify(partsToSave(first)) === JSON.stringify(partsToSave(second));
}

/** The kept meter, while the blocks give the same meter as then; else the setup. */
export function restoreMeter(kept: PlainValue | undefined, setup: ToolMeter): ToolMeter {
  if (!isPlainObject(kept)) return setup;
  const setupThen = readMeter(kept.setup);
  if (setupThen === undefined || !isSameMeter(setupThen, setup)) return setup;
  return readMeter(kept.meter) ?? setup;
}
