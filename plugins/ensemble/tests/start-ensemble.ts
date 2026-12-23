import { makeBaseStandIns } from '@rbs/kernel';
import { makePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';

/** Starts ensemble with only its needs: its optional needs, turtle and data, stay off. */
export function startEnsemble() {
  return startWithBase(
    [{ info, load: () => Promise.resolve(contents) }, makePlugin('logic')],
    [info.name],
    makeBaseStandIns(),
  );
}
