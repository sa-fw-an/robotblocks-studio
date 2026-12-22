import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';

/** The sliders' frequencies as the project keeps them, with the ones the tool block's hertz blocks gave. */
export function slidersToSave(frequencies: readonly number[], setup: readonly number[]) {
  return { frequencies: [...frequencies], setup: [...setup] };
}

/** The kept frequencies, while the tool block's hertz blocks are as they were then; else the setup. */
export function restoreSliders(kept: PlainValue | undefined, setup: readonly number[]): number[] {
  if (!isPlainObject(kept) || JSON.stringify(kept.setup) !== JSON.stringify(setup)) {
    return [...setup];
  }
  const { frequencies } = kept;
  if (!isList(frequencies) || frequencies.length !== setup.length) return [...setup];
  const isHertz = (hz: PlainValue): hz is number => typeof hz === 'number' && hz > 0;
  return frequencies.every(isHertz) ? [...frequencies] : [...setup];
}
