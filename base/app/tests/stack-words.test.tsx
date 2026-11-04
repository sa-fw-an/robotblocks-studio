// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { stackWords } from '../src/editor/palette-blocks';
import { mountEditor } from './editor-mount';
import { makeToyProject } from './editor-test-base';

afterEach(cleanup);

test('a stack’s words leave out a slot with a block plugged in, with one space between words', async () => {
  const project = makeToyProject(
    {
      p1: { name: 'toy.plus', slots: { left: { block: 'n1' }, right: 0 } },
      n1: { name: 'toy.number', slots: { value: 5 } },
    },
    [{ top: 'p1', x: 0, y: 0 }],
  );
  const { editor } = await mountEditor(project);

  const layout = editor.layoutMoving(project, { kind: 'existing', block: 'p1', justThis: false });

  expect(stackWords(layout)).toBe('+ 0 5');
});
