import { makeBaseStandIns } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { makeFakeSound } from './fakes';

// Finds words like `drums.sounds.kick` in the English file, or gives back the key.
function findEnglish(fullKey: string): string {
  let found: PlainValue = { drums: english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

/** Starts drums with only its needs: a fake `sound` service, and an empty `music`. */
export async function startDrums(
  drumSlotValues: PlainValue[] = [],
  dropdownValues: PlainValue[] = [],
) {
  const { sound, record } = makeFakeSound();
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  const slotValues: Record<string, PlainValue[]> = {
    'drums.drum': drumSlotValues,
    dropdown: dropdownValues,
  };
  base.program.findSlotValues = (slotType) => slotValues[slotType] ?? [];
  // The clock reads 10 s and run time 0 was at clock time 4, so "now" is run time 6.
  base.time = { ...base.time, now: () => 10, toClockTime: (runTime) => runTime + 4 };
  const kernel = await startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('sound', { sound }),
      makePlugin('music'),
    ],
    [info.name],
    base,
  );
  return { kernel, record };
}
