import { readFileSync } from 'node:fs';
import { listPalettes, makeFindText } from '@rbs/app';
import { isBlockShown, listTemplateBlocks, readPresetFile } from '@rbs/kernel';
import { mouthsOf } from '@rbs/plugin-api';
import type { PlainObject, TemplateBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { startTestBase } from './test-base';

const EVERY_PLUGIN = catalog.map((entry) => entry.info.name);

// Each plugin's English words, under its name, as the app loads them.
const ENGLISH = import.meta.glob<PlainObject>('../../../plugins/*/text/en.json', {
  eager: true,
  import: 'default',
});
const englishWords = Object.fromEntries(
  Object.entries(ENGLISH).map(([path, words]) => [path.split('/').at(-3) ?? '', words]),
);

const base = await startTestBase(EVERY_PLUGIN);
const templates = [...base.kernel.registry.templates].map(([fullName, template]) => ({
  fullName,
  template,
}));

// What a template asks for that its block doesn't have: an unknown block, slot or mouth.
function findProblems(block: TemplateBlock): string[] {
  const definition = base.kernel.registry.blocks.get(block.name);
  if (definition === undefined) return [`no block ${block.name}`];
  const slots = Object.keys({ ...block.slots, ...block.plugged });
  const mouths = Object.keys(block.inside ?? {});
  const unknownSlots = slots.filter((slot) => !(slot in (definition.slots ?? {})));
  const unknownMouths = mouths.filter((mouth) => !mouthsOf(definition).includes(mouth));
  return [
    ...unknownSlots.map((slot) => `${block.name}: no slot ${slot}`),
    ...unknownMouths.map((mouth) => `${block.name}: no mouth ${mouth}`),
  ];
}

test('every block, slot and mouth of each template exists', () => {
  const problems = templates.flatMap(({ fullName, template }) =>
    listTemplateBlocks(template.block)
      .flatMap(findProblems)
      .map((problem) => `${fullName}: ${problem}`),
  );

  expect(problems).toEqual([]);
});

test('each template has English words', () => {
  const findText = makeFindText({}, englishWords);
  const keys = templates.map(({ fullName }) => fullName.replace('.', '.templates.'));

  expect(keys.filter((key) => findText(key) === key)).toEqual([]);
});

test('the Starter preset shows note as a 1/4 note with sol 4 inside, not a bare note', () => {
  const starterText = readFileSync(
    new URL('../../../presets/starter.json', import.meta.url),
    'utf8',
  );
  const starter = readPresetFile(starterText);
  const groups = listPalettes(base.kernel, makeFindText({}, {}), (name) =>
    isBlockShown(starter, name),
  );

  const rhythm = groups
    .flatMap((group) => group.palettes)
    .find((palette) => palette.fullName === 'music.rhythm');
  expect(rhythm?.entries[0]).toEqual({ kind: 'template', fullName: 'music.note' });
  expect(rhythm?.entries).not.toContainEqual({ kind: 'block', fullName: 'music.note' });
});
