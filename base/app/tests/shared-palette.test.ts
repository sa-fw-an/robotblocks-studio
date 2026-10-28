import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PluginContents } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { listPalettes, lookUpBlock, makeFindText } from '../src/index';
import { SEA_CONTENTS } from './test-base';

const SHOW_ALL = () => true;
const findText = makeFindText({}, {});

function label(name: string, needs: string[]) {
  return { name, version: 1, api: PLUGIN_API_VERSION, title: name, description: '', needs };
}

// A tool plugin puts its tool block in the sea's palette, as tool plugins do with the Tools palette (11 §6.1).
const NET: PluginContents = {
  blocks: [
    { name: 'net-maker', palette: 'sea.waves', shape: 'start', trigger: 'tool', tool: 'net' },
  ],
};

function startSeaAndNet() {
  return startPlugins({
    catalog: [
      { info: label('sea', []), load: () => Promise.resolve(SEA_CONTENTS) },
      { info: label('net', ['sea']), load: () => Promise.resolve(NET) },
    ],
    chosen: ['sea', 'net'],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
}

test("a block can sit in a palette of a plugin it needs, after that palette's own blocks (03 §5)", async () => {
  const kernel = await startSeaAndNet();

  const waves = listPalettes(kernel, findText, SHOW_ALL)[0]?.palettes[0];

  const names = (waves?.entries ?? []).map((entry) => entry.fullName);
  expect(names).toEqual(['sea.start', 'sea.swim', 'sea.if-wet', 'net.net-maker']);
});

test("a block in another plugin's palette takes that palette's colour", async () => {
  const kernel = await startSeaAndNet();

  expect(lookUpBlock(kernel.registry, findText, 'net.net-maker')?.colorName).toBe('sea.waves');
});
