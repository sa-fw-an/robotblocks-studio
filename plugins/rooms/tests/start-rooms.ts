import { makeBaseStandIns } from '@rbs/kernel';
import type { BaseParts } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { makeServicePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import type { ServerAnswer, ServerCheckService } from '../../server-check/services';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };

// The words for a full text key, from this plugin's English words, like a running app finds them.
function findEnglish(fullKey: string): string {
  let found: PlainValue = { rooms: english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

/** Starts the plugin with a stand-in server-check, whose server gives `answer` to every call. `watchers` holds who
 * listens to the server's connection. */
export function startRooms(
  answer: ServerAnswer = { isOk: false, error: 'no-answer' },
  base: Partial<BaseParts> = {},
  watchers = new Set<object>(),
) {
  const service: ServerCheckService = {
    checkFeature: () => Promise.resolve({ isOn: true, address: 'http://rooms.test' }),
    watchFeature: (_feature, show) => {
      watchers.add(show);
      show({ isOn: true, address: 'http://rooms.test' });
      return () => {
        watchers.delete(show);
      };
    },
    whyOff: (reason) => reason,
    call: () => Promise.resolve(answer),
  };
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('server-check', { 'server-check': service }),
    ],
    [info.name],
    { ...makeBaseStandIns(), findText: findEnglish, ...base },
  );
}
