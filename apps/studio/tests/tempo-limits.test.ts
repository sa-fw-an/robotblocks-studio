import { expect, test } from 'vitest';
import { changeBlocks } from '../../../plugins/import-song/change-blocks';
import { TEMPO_SETTING } from '../../../plugins/music/settings';
import { keepTempo } from '../../../plugins/tempo-tool/tempo-model';

const { min, max } = TEMPO_SETTING.rules;

// The tempo the importers write for a song at this one.
function importedTempo(quartersPerMinute: number) {
  const at = { top: 0, bottom: 1 };
  const [change] = changeBlocks([{ kind: 'tempo', at, quartersPerMinute }], 4);
  return change?.block.slots?.bpm;
}

test("the Tempo tool and the importers stop at music's own lowest and highest", () => {
  expect([keepTempo(min - 1), keepTempo(max + 1)]).toEqual([min, max]);
  expect([importedTempo(min - 1), importedTempo(max + 1)]).toEqual([min, max]);
});
