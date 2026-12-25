import { makeBaseStandIns } from '@rbs/kernel';
import type { BaseParts } from '@rbs/kernel';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import { makeServicePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import type { QrCodeService } from '../../qr-code/services';
import type { ServerAnswer, ServerCheckService } from '../../server-check/services';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };

// The words for a full text key, from this plugin's English words, like a running app finds them.
const findEnglish = makeFindWords({ rooms: english });

/** Starts the plugin with a stand-in server-check, whose server gives `answer` to every call. `watchers` holds who
 * listens to the server's connection. With `qrCode`, a stand-in qr-code plugin is on too. */
export function startRooms(
  answer: ServerAnswer = { isOk: false, error: 'no-answer' },
  base: Partial<BaseParts> = {},
  watchers = new Set<object>(),
  qrCode?: QrCodeService,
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
      ...(qrCode === undefined ? [] : [makeServicePlugin('qr-code', { 'qr-code': qrCode })]),
    ],
    [info.name, ...(qrCode === undefined ? [] : ['qr-code'])],
    { ...makeBaseStandIns(), findText: findEnglish, ...base },
  );
}
