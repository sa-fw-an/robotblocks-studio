import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, PluginApi } from '@rbs/plugin-api';
import { readWheelMode } from './start-mode';
import type { WheelMode } from './wheel-tunings';

/** A mode a person saved, by the name they gave it. */
export type OwnMode = WheelMode & { name: string };

/** The longest name, so it fits in the middle of the wheel. */
export const LONGEST_NAME = 20;

// Kept data may be anything, so a mode that doesn't read back is left out.
function readOwnMode(api: PluginApi, kept: PlainValue): OwnMode[] {
  const mode = readWheelMode(api, kept);
  if (mode === undefined || !isPlainObject(kept) || typeof kept.name !== 'string') return [];
  const name = kept.name.trim().slice(0, LONGEST_NAME);
  return name === '' ? [] : [{ ...mode, name }];
}

/** The modes saved in this browser, in the order of their names. */
export function readOwnModes(api: PluginApi, saved: PlainValue | undefined): OwnMode[] {
  if (!isPlainObject(saved) || !isList(saved.ownModes)) return [];
  return saved.ownModes.flatMap((kept) => readOwnMode(api, kept));
}

/** The browser's kept data: the last mode on the wheel, and the saved modes. */
export function browserData(mode: WheelMode, ownModes: readonly OwnMode[]): PlainValue {
  return {
    steps: [...mode.steps],
    tuning: mode.tuning,
    ownModes: ownModes.map(({ name, steps, tuning }) => ({ name, steps: [...steps], tuning })),
  };
}

/** The saved modes with this one added, in the place of one with the same name. */
export function addOwnMode(ownModes: readonly OwnMode[], added: OwnMode): OwnMode[] {
  const others = ownModes.filter((own) => own.name !== added.name);
  return [...others, added].toSorted((first, second) => first.name.localeCompare(second.name));
}

/** The saved mode the wheel shows now: the same steps in the same tuning. */
export function findOwnMode(ownModes: readonly OwnMode[], mode: WheelMode): OwnMode | undefined {
  const pattern = mode.steps.join(' ');
  return ownModes.find((own) => own.tuning === mode.tuning && own.steps.join(' ') === pattern);
}
