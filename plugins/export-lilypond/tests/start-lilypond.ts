import { makeBaseStandIns } from '@rbs/kernel';
import type { PlainValue } from '@rbs/plugin-api';
import { makePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';

/** Starts this plugin with empty stand-ins for its needs, and settings kept in a map. */
export function startWithOnlyItsNeeds() {
  const settings = new Map<string, PlainValue>();
  return startWithBase(
    [
      makePlugin('music'),
      makePlugin('score'),
      makePlugin('logic'),
      { info, load: () => Promise.resolve(contents) },
    ],
    ['music', 'score', 'logic', info.name],
    {
      ...makeBaseStandIns(),
      readSetting: (fullName, setting) => settings.get(fullName) ?? setting.default,
      changeUserSetting: (fullName, value) => settings.set(fullName, value),
    },
  );
}
