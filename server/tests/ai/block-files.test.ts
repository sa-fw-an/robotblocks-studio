import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { DATA_FOLDER } from '../../ai/block-specs.ts';
import { blockDocument, readKnowledge } from '../../ai/build-knowledge.ts';
import { blockSpecOf, readBlockShape } from '../../ai/read-block-files.ts';

const REPEAT_FILE = `export default defineBlock({
  name: 'repeat',
  palette: 'flow',
  shape: 'holder',
  slots: { times: { type: 'number', default: 4 } },
  mouths: ['do'],
});`;

const REPEAT_TEXT = {
  title: 'Logic',
  palettes: { flow: 'Flow' },
  repeat: {
    label: 'repeat',
    slots: { times: 'times' },
    help: 'Runs the blocks inside it this many times.',
  },
};

test("a block file's shape, palette and mouths are read from its definition", () => {
  expect(readBlockShape(REPEAT_FILE)).toEqual({
    shape: 'holder',
    palette: 'flow',
    trigger: '',
    mouths: ['do'],
  });
});

test('a start block has one mouth, and its trigger is read, by name or as an event', () => {
  expect(readBlockShape("shape: 'start',\n  trigger: 'play',")).toMatchObject({
    trigger: 'play',
    mouths: ['do'],
  });
  expect(readBlockShape("shape: 'start',\n  trigger: { on: 'sensors.keyPressed' },")).toMatchObject(
    {
      trigger: 'event',
    },
  );
});

test("a block's spec takes its words from the plugin's English text, and becomes a card", () => {
  const spec = blockSpecOf('logic', 'repeat', readBlockShape(REPEAT_FILE), REPEAT_TEXT);

  expect(spec).toEqual({
    name: 'logic.repeat',
    plugin: 'Logic',
    palette: 'Flow',
    label: 'repeat',
    shape: 'holder',
    trigger: '',
    slots: [{ name: 'times', label: 'times' }],
    mouths: [{ name: 'do', label: 'do' }],
    help: 'Runs the blocks inside it this many times.',
  });
  expect(blockDocument(spec).text).toBe(
    'Block: repeat (full name logic.repeat). Palette: Flow, in the Logic plugin. Slots: times. It holds other blocks inside it. Runs the blocks inside it this many times.',
  );
});

test('the data files are up to date with the plugins and examples (run pnpm --filter @rbs/server knowledge)', () => {
  const root = fileURLToPath(new URL('../../../', import.meta.url));
  const { blocks, documents } = readKnowledge(root);
  const saved = (file: string): unknown =>
    JSON.parse(readFileSync(new URL(file, DATA_FOLDER), 'utf8'));

  expect(saved('blocks.json')).toEqual(blocks);
  expect(saved('knowledge.json')).toEqual(documents);
});
