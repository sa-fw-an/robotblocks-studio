import { makeBaseStandIns } from '@rbs/kernel';
import { makePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';

/** Starts program-blocks with only its needs. */
export function startProgramBlocks() {
  return startWithBase(
    [{ info, load: () => Promise.resolve(contents) }, makePlugin('logic')],
    [info.name],
    makeBaseStandIns(),
  );
}
