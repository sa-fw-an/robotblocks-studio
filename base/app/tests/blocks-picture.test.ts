import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ARM_WIDTH, PLUG_WIDTH } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import appText from '../text/en.json' with { type: 'json' };
import { makeEditorView, makeFindText } from '../src/index';
import { makeBlockEditor, makeEditorState } from '../src/editor/block-editor';
import { drawBlocksPicture } from '../src/export/blocks-picture';
import { makePeopleStore } from '../src/editor/people-store';
import { makeFragments } from '../src/editor/fragments';
import { makeUserSettings } from '../src/storage/user-settings';
import { makeMemoryDatabase } from './memory-database';
import { makeMemorySettings } from './editor-mount';
import { TOY_TEXT, makeToyProject, makeToyWorld } from './editor-test-base';

// start { step 10, say "a < b & c" } and, beside it, if { } else { stop } with "+" in its slot.
const PROJECT = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'st' } },
    st: { name: 'toy.step', slots: { far: 10 }, next: 'sa' },
    sa: { name: 'toy.say', slots: { words: 'a < b & c' } },
    ch: { name: 'toy.if-else', slots: { test: false }, inside: { else: 'sp' } },
    sp: { name: 'toy.stop' },
    pl: { name: 'toy.plus', slots: { left: 1, right: 2 } },
    gone: { name: 'old.block' },
  },
  [
    { top: 'go', x: 0, y: 0 },
    { top: 'ch', x: 300, y: -40 },
    { top: 'pl', x: 20, y: 200 },
    { top: 'gone', x: 300, y: 200 },
  ],
);

// Every colour is its variable's name, so the test reads which colour went where.
function findColor(variable: string): string {
  return `[${variable}]`;
}

async function layoutsOf(project: Project = PROJECT) {
  const world = await makeToyWorld(project);
  const editor = makeBlockEditor(
    {
      source: world.source,
      registry: world.kernel.registry,
      apiFor: (plugin) => world.kernel.apiFor(plugin),
      findText: makeFindText({}, { ...TOY_TEXT, ...appText }),
      palettes: [],
      findOffPlugin: () => undefined,
      view: makeEditorView(),
      // Eight px a letter, so the layout is the same on every computer.
      measureText: (text) => text.length * 8,
      runStack: () => undefined,
      playFrom: () => undefined,
      fragments: makeFragments({
        setup: world.setup,
        readProject: () => world.source.read(),
        storedAssetHashes: () => Promise.resolve(new Set()),
        reportProblems: () => undefined,
      }),
      userSettings: makeMemorySettings(),
      readAsset: () => Promise.resolve(undefined),
    },
    makeEditorState({
      people: makePeopleStore(),
      messages: world.kernel.messages,
      takeDueHighlights: () => [],
      loopedBlock: () => undefined,
      source: world.source,
      viewStates: makeUserSettings(makeMemoryDatabase()),
    }),
  );
  return editor.layoutsFor(world.source.read());
}

const FONT = 'sans-serif';

test('the blocks picture matches its golden file: outlines, words, slots and a placeholder', async () => {
  const picture = drawBlocksPicture(await layoutsOf(), findColor, false, FONT);

  const golden = readFileSync(new URL('blocks-picture.svg', import.meta.url), 'utf8');
  expect(picture).toBe(golden);
});

test('the blocks picture escapes words, so a project can never add markup to it', async () => {
  const picture = drawBlocksPicture(await layoutsOf(), findColor, false, FONT);

  expect(picture).toContain('>a &lt; b &amp; c</text>');
  expect(picture).not.toContain('a < b');
});

const CAT = { id: 'a1', name: 'cat.png', type: 'image/png', size: 1, hash: '', file: '' };

// One block with the cat picture in its file slot.
async function drawWithCat(name: string): Promise<string> {
  const block = { name, slots: { file: { asset: CAT.id } } };
  const project = makeToyProject({ photo: block }, [{ top: 'photo', x: 0, y: 0 }]);
  project.assets.push(CAT);
  return drawBlocksPicture(await layoutsOf(project), findColor, false, FONT);
}

test('a file in a slot whose plugin is off is drawn by its name, never as raw data', async () => {
  const picture = await drawWithCat('gone.photo');

  expect(picture).toContain('>cat.png</text>');
  expect(picture).not.toContain('asset');
});

test('a picture file is drawn as an icon, since its name does not fit its box', async () => {
  const picture = await drawWithCat('toy.picture');

  expect(picture).not.toContain('cat.png');
  expect(picture).toContain('fill="none"');
});

test('signs an SVG file may not hold are left out of its words', async () => {
  const project = makeToyProject({ sa: { name: 'toy.say', slots: { words: 'a\u000Bb' } } }, [
    { top: 'sa', x: 0, y: 0 },
  ]);

  expect(drawBlocksPicture(await layoutsOf(project), findColor, false, FONT)).toContain('>ab<');
});

test('the picture is as big as its stacks plus a margin, even where a stack sits above 0', async () => {
  const picture = drawBlocksPicture(await layoutsOf(), findColor, false, FONT);

  expect(picture).toMatch(/^<svg [^>]*viewBox="-16 -56 /);
});

test('the picture has no empty space when every stack is far from the corner', async () => {
  const [stack] = await layoutsOf();
  if (stack === undefined) throw new Error('No stack was laid out');

  const picture = drawBlocksPicture([{ ...stack, x: 3000, y: 2500 }], findColor, false, FONT);

  expect(picture).toContain(`viewBox="2984 2484 ${stack.width + 32} ${stack.height + 32}"`);
});

test('a project with no blocks gives an empty picture of just the margin', () => {
  expect(drawBlocksPicture([], findColor, false, FONT)).toContain(
    'width="32" height="32" viewBox="-16 -16 32 32"',
  );
});

test("the blocks in a Value's mouth start after its plug and its arm", async () => {
  const project = makeToyProject(
    {
      sa: { name: 'toy.say', slots: { words: { block: 'co' } } },
      co: { name: 'toy.count-inside', inside: { do: 'st' } },
      st: { name: 'toy.step', slots: { far: { block: 'pl' } }, next: 'sb' },
      pl: { name: 'toy.plus', slots: { left: 1, right: 2 } },
      sb: { name: 'toy.say', slots: { words: 'below' } },
    },
    [{ top: 'sa', x: 0, y: 0 }],
  );

  const boxes = (await layoutsOf(project)).flatMap((layout) => layout.boxes);
  const boxOf = (id: string) => boxes.find((box) => box.id === id);

  expect(boxOf('st')?.x).toBe((boxOf('co')?.x ?? 0) + PLUG_WIDTH + ARM_WIDTH);
});

test('right to left, the blocks are mirrored and their words still read the right way round', async () => {
  const picture = drawBlocksPicture(await layoutsOf(), findColor, true, FONT);

  const [, left = '', width = ''] = /viewBox="(\S+) \S+ (\S+)/.exec(picture) ?? [];
  expect(Number(left) + Number(width)).toBe(16);
  expect(picture).toContain('<g transform="scale(-1 1)"');
  expect(picture.match(/<text /g)).toHaveLength(
    picture.match(/<text transform="scale\(-1 1\)" x="-/g)?.length ?? 0,
  );
});
