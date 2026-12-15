// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { findBox } from '../src/editor/find-box';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';

afterEach(cleanup);

// Two stacks: start { step } and say.
const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 } },
    a2: { name: 'toy.say', slots: { words: 'hi' } },
  },
  [
    { top: 'go', x: 0, y: 0 },
    { top: 'a2', x: 300, y: 0 },
  ],
);

test('findBox finds a block and the stack it is drawn in', async () => {
  const { editor } = await mountEditor(project);
  const layouts = editor.layoutsFor(project);

  const found = findBox(layouts, 'a1');

  expect(found?.box.id).toBe('a1');
  expect(found?.stack.top).toBe('go');
});

test('findBox gives undefined for a block that is not laid out', async () => {
  const { editor } = await mountEditor(project);

  expect(findBox(editor.layoutsFor(project), 'gone')).toBeUndefined();
});
