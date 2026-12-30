import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { isSameMeter, makeMeter } from './meter-model';
import type { ToolMeter } from './meter-model';

function partsToSave({ beats, beatValue, strongBeats }: ToolMeter): PlainValue {
  return {
    beats,
    beatValue: { top: beatValue.top, bottom: beatValue.bottom },
    strongBeats: [...strongBeats],
  };
}

/** What the project keeps of the tool: its meter, the meter the blocks gave, the ids of the blocks it made, and the meter the program's own blocks held, if any. */
export type MeterWork = {
  meter: ToolMeter;
  setup: ToolMeter;
  made: PlainValue | undefined;
  inProgram: ToolMeter | undefined;
};

/** The tool's work as the project keeps it. */
export function meterToSave({ meter, setup, made, inProgram }: MeterWork): PlainValue {
  const kept = { meter: partsToSave(meter), setup: partsToSave(setup), made: made ?? [] };
  return inProgram === undefined ? kept : { ...kept, inProgram: partsToSave(inProgram) };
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

// Meters like 6/4 once began strong only on beat 1, and work kept then must still be found.
function hasSameSetup(setupThen: ToolMeter, setup: ToolMeter): boolean {
  if (isSameMeter(setupThen, setup)) return true;
  const isStrongOnOne = setupThen.strongBeats.join() === '1';
  return isStrongOnOne && isSameMeter(makeMeter(setupThen.beats, setupThen.beatValue), setup);
}

/** The meter the program's own blocks held when the work was kept; undefined when there were none. */
export function keptInProgram(kept: PlainValue | undefined): ToolMeter | undefined {
  return isPlainObject(kept) ? readMeter(kept.inProgram) : undefined;
}

/** The kept meter, while the blocks give the same meter as then; else undefined. */
export function restoreMeter(
  kept: PlainValue | undefined,
  setup: ToolMeter,
): ToolMeter | undefined {
  if (!isPlainObject(kept)) return undefined;
  const setupThen = readMeter(kept.setup);
  if (setupThen === undefined || !hasSameSetup(setupThen, setup)) return undefined;
  return readMeter(kept.meter);
}
