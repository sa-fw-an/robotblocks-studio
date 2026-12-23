import type { PluginContents, ProjectBlock, TemplateDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { templateToMoving } from '../src/editor/template-blocks';
import { listPalettes, makeFindText } from '../src/index';
import { makeEmptyProject } from '@rbs/program';
import { SEA_CONTENTS, startSea } from './test-base';

const SHOW_ALL: (fullName: string) => boolean = () => true;
const findText = makeFindText({}, {});
const emptyProject = makeEmptyProject({ id: 'p1', title: '', now: '', appVersion: '0.1.0' });

const FAR_SWIM: TemplateDefinition = {
  name: 'far-swim',
  palette: 'waves',
  block: { name: 'sea.swim', slots: { far: 10 } },
};
const WET_SWIM: TemplateDefinition = {
  name: 'wet-swim',
  palette: 'waves',
  block: {
    name: 'sea.if-wet',
    inside: { then: [{ name: 'sea.swim' }, { name: 'sea.swim', slots: { far: 2 } }] },
  },
  insteadOf: 'sea.if-wet',
};

// The blocks in one mouth of a block, top first.
function listMouth(
  blocks: Record<string, ProjectBlock>,
  holder: ProjectBlock | undefined,
  mouth: string,
): ProjectBlock[] {
  const found: ProjectBlock[] = [];
  let block = blocks[holder?.inside?.[mouth] ?? ''];
  while (block !== undefined) {
    found.push(block);
    block = blocks[block.next ?? ''];
  }
  return found;
}

function withTemplates(...templates: TemplateDefinition[]): PluginContents {
  return { ...SEA_CONTENTS, templates };
}

async function wavesEntries(contents: PluginContents, isShown = SHOW_ALL) {
  const kernel = await startSea(contents);
  const waves = listPalettes(kernel, findText, isShown)[0]?.palettes[0];
  return (waves?.entries ?? []).map((entry) => `${entry.kind} ${entry.fullName}`);
}

test('a template sits on its palette right after its top block', async () => {
  expect(await wavesEntries(withTemplates(FAR_SWIM))).toEqual([
    'block sea.start',
    'block sea.swim',
    'template sea.far-swim',
    'block sea.if-wet',
  ]);
});

test('a template shown instead of a block takes that block’s place', async () => {
  expect(await wavesEntries(withTemplates(WET_SWIM))).toEqual([
    'block sea.start',
    'block sea.swim',
    'template sea.wet-swim',
  ]);
});

test('a template that uses a block the preset hides is hidden too, and its block comes back', async () => {
  const entries = await wavesEntries(withTemplates(WET_SWIM), (name) => name !== 'sea.swim');

  expect(entries).toEqual(['block sea.start', 'block sea.if-wet']);
});

test('a template that uses a block of an optional plugin that is off is hidden, and its block comes back', async () => {
  const withTide: TemplateDefinition = {
    ...WET_SWIM,
    block: { name: 'sea.if-wet', inside: { then: [{ name: 'tide.flow' }] } },
  };

  expect(await wavesEntries(withTemplates(withTide))).toEqual([
    'block sea.start',
    'block sea.swim',
    'block sea.if-wet',
  ]);
});

test('a template becomes new blocks: its slot values over the defaults, and its mouths filled in order', async () => {
  const kernel = await startSea(withTemplates(WET_SWIM));

  const moving = templateToMoving(kernel.registry, emptyProject, 'sea.wet-swim');

  if (moving?.kind !== 'new') throw new Error('The template made no new blocks');
  const top = moving.blocks[moving.top];
  expect(Object.keys(moving.blocks)).toHaveLength(3);
  expect(top?.name).toBe('sea.if-wet');
  expect(listMouth(moving.blocks, top, 'then').map((block) => block.slots)).toEqual([
    { far: 4 },
    { far: 2 },
  ]);
});

test('a template that uses a block that is off makes no blocks', async () => {
  const missing = { ...FAR_SWIM, block: { name: 'sea.dive' } };
  const kernel = await startSea(withTemplates(missing));

  expect(templateToMoving(kernel.registry, emptyProject, 'sea.far-swim')).toBe(undefined);
});
