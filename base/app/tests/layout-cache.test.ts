import { expect, test } from 'vitest';
import type { EditStep } from '@rbs/plugin-api';
import appText from '../text/en.json' with { type: 'json' };
import { makeEditorView, makeFindText } from '../src/index';
import { makeBlockEditor, makeEditorState } from '../src/editor/block-editor';
import type { BlockEditor } from '../src/editor/block-editor';
import { makePeopleStore } from '../src/editor/people-store';
import { makeFragments } from '../src/editor/fragments';
import { makeUserSettings } from '../src/storage/user-settings';
import { makeMemoryDatabase } from './memory-database';
import { TOY_TEXT, makeToyProject, makeToyWorld } from './editor-test-base';
import type { ToyWorld } from './editor-test-base';

// Two stacks: start { step 10, say hi } and repeat 3 { step 5 }.
const twoStacks = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'st' } },
    st: { name: 'toy.step', slots: { far: 10 }, next: 'sa' },
    sa: { name: 'toy.say', slots: { words: 'hi' } },
    re: { name: 'toy.repeat', slots: { times: 3 }, inside: { do: 'st2' } },
    st2: { name: 'toy.step', slots: { far: 5 } },
  },
  [
    { top: 'go', x: 0, y: 0 },
    { top: 're', x: 300, y: 0 },
  ],
);

// Layouts never read user settings, so these keep nothing.
const NO_USER_SETTINGS = {
  read: () => ({}),
  subscribe: () => () => undefined,
  change: () => Promise.resolve(),
};

// An editor whose text measuring writes down every text it measures.
async function makeCountingEditor(): Promise<{
  world: ToyWorld;
  editor: BlockEditor;
  measured: string[];
}> {
  const world = await makeToyWorld(twoStacks);
  const measured: string[] = [];
  const findText = makeFindText({}, { ...TOY_TEXT, ...appText });
  const editor = makeBlockEditor(
    {
      source: world.source,
      registry: world.kernel.registry,
      apiFor: (plugin) => world.kernel.apiFor(plugin),
      findText,
      ...{ palettes: [], findOffPlugin: () => undefined },
      view: makeEditorView(),
      measureText: (text) => {
        measured.push(text);
        return text.length * 8;
      },
      runStack: () => undefined,
      playFrom: () => undefined,
      fragments: makeFragments({
        setup: world.setup,
        readProject: () => world.source.read(),
        storedAssetHashes: () => Promise.resolve(new Set()),
        reportProblems: () => undefined,
      }),
      userSettings: NO_USER_SETTINGS,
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
  return { world, editor, measured };
}

function setFar(after: number): EditStep {
  return {
    label: 'editor.steps.setSlot',
    source: 'user',
    changes: [{ kind: 'setSlot', id: 'st', slot: 'far', before: 10, after }],
    focus: ['st'],
  };
}

test('changing one slot re-measures only that block and the blocks that hold it', async () => {
  const { world, editor, measured } = await makeCountingEditor();
  editor.layoutsFor(world.source.read());
  measured.length = 0;

  world.source.apply(setFar(77));
  editor.layoutsFor(world.source.read());

  expect(measured).toContain('77');
  expect(measured).toContain('step');
  expect(measured).toContain('start');
  expect(measured).not.toContain('say');
  expect(measured).not.toContain('hi');
  expect(measured).not.toContain('repeat');
  expect(measured).not.toContain('5');
});

test('an unchanged stack keeps the very same layout after an edit elsewhere', async () => {
  const { world, editor } = await makeCountingEditor();
  const [, repeatBefore] = editor.layoutsFor(world.source.read());

  world.source.apply(setFar(77));
  const [, repeatAfter] = editor.layoutsFor(world.source.read());

  expect(repeatAfter).toBe(repeatBefore);
});

test('a changed slot lays out the same as a fresh editor would', async () => {
  const { world, editor } = await makeCountingEditor();
  editor.layoutsFor(world.source.read());
  world.source.apply(setFar(77));
  const fresh = await makeCountingEditor();
  fresh.world.source.apply(setFar(77));

  expect(editor.layoutsFor(world.source.read())).toEqual(
    fresh.editor.layoutsFor(fresh.world.source.read()),
  );
});
