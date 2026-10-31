import { expect, test } from 'vitest';
import { makeEditorView } from '../src/index';

test('a new editor view has nothing focused, selected, open or flashing', () => {
  expect(makeEditorView().getState()).toEqual({
    focus: undefined,
    selection: [],
    openPicker: undefined,
    flashing: undefined,
  });
});

test('two editor views keep their own focus', () => {
  const first = makeEditorView();
  const second = makeEditorView();

  first.setState({ focus: { block: 'b1', slot: 'times' } });

  expect(second.getState().focus).toBeUndefined();
});
