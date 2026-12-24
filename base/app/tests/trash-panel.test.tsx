// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { deleteBlocks } from '../src/editor/block-actions';
import { deleteSelection } from '../src/editor/selection-actions';
import { restoreAll } from '../src/editor/trash';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(cleanup);

const MINUTE_MS = 60_000;

// start → [a1, a2]; a loose repeat b1 to the right.
function makeProject() {
  return makeToyProject(
    {
      go: { name: 'toy.start', inside: { do: 'a1' } },
      a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
      a2: { name: 'toy.say', slots: { words: 'hi' } },
      b1: { name: 'toy.repeat', slots: { times: 4 } },
    },
    [
      { top: 'go', x: 0, y: 0 },
      { top: 'b1', x: 400, y: 0 },
    ],
  );
}

// Deletes both stacks, so the trash holds the repeat first (newest), then the start stack.
async function openTrashWithTwo(): Promise<{ mounted: MountedEditor; items: HTMLElement[] }> {
  const mounted = await mountEditor(makeProject());
  deleteBlocks(mounted.editor, 'go', false);
  deleteBlocks(mounted.editor, 'b1', false);
  fireEvent.click(screen.getByRole('button', { name: 'Trash' }));
  const panel = screen.getByRole('region', { name: 'Trash' });
  return { mounted, items: within(panel).getAllByRole('listitem') };
}

test('each trash item shows a picture of its own blocks', async () => {
  const { items } = await openTrashWithTwo();

  const [repeat, start] = items.map((item) => item.querySelector('.rbs-trash-picture'));
  expect(repeat?.querySelectorAll('.rbs-block')).toHaveLength(1);
  expect(start?.querySelectorAll('.rbs-block')).toHaveLength(3);
  expect(start?.textContent).toContain('hi');
});

test('a screen reader hears what each item is, how many blocks, and when it was deleted', async () => {
  const { items } = await openTrashWithTwo();

  expect(items[0]?.getAttribute('aria-label')).toBe('repeat, 1 block, deleted just now');
  expect(items[1]?.getAttribute('aria-label')).toBe('start, 3 blocks, deleted just now');
});

test('an older delete says how long ago, in minutes, hours or days', async () => {
  const mounted = await mountEditor(makeProject());
  deleteBlocks(mounted.editor, 'b1', false);
  const [deleted] = mounted.editor.trash.getState().items;
  if (deleted === undefined) throw new Error('The delete is not in the trash');
  const minutesAgo = (minutes: number) => ({
    ...deleted,
    top: `b${minutes}`,
    deletedAt: Date.now() - minutes * MINUTE_MS,
  });
  mounted.editor.trash.setState({ items: [minutesAgo(5), minutesAgo(180), minutesAgo(2880)] });
  fireEvent.click(screen.getByRole('button', { name: 'Trash' }));

  const labels = screen.getAllByRole('listitem').map((item) => item.getAttribute('aria-label'));
  expect(labels).toEqual([
    'repeat, 1 block, deleted 5 minutes ago',
    'repeat, 1 block, deleted 3 hours ago',
    'repeat, 1 block, deleted 2 days ago',
  ]);
});

test('Restore on one item puts back only that stack', async () => {
  const { mounted, items } = await openTrashWithTwo();

  fireEvent.click(within(items[1] ?? document.body).getByRole('button', { name: 'Restore' }));

  await waitFor(() => {
    expect(mounted.source.read().stacks).toHaveLength(1);
  });
  expect(mounted.editor.trash.getState().items.map((item) => item.top)).toEqual(['b1']);
});

test('Delete forever asks first, then takes the item out without touching the project', async () => {
  const { mounted, items } = await openTrashWithTwo();
  const repeat = within(items[0] ?? document.body);

  fireEvent.click(repeat.getByRole('button', { name: 'Delete forever' }));
  expect(mounted.editor.trash.getState().items).toHaveLength(2);
  const question = within(
    screen.getByRole('alertdialog', { name: 'Delete this for good?', description: /^repeat, / }),
  );
  expect(document.activeElement?.textContent).toBe('Keep it');
  fireEvent.click(question.getByRole('button', { name: 'Delete forever' }));

  expect(mounted.editor.trash.getState().items.map((item) => item.top)).toEqual(['go']);
  expect(mounted.source.read().stacks).toEqual([]);
});

test('arrow keys move between items, Delete asks first, and Enter restores', async () => {
  const { mounted, items } = await openTrashWithTwo();
  const [repeat, start] = items;
  repeat?.focus();

  fireEvent.keyDown(repeat ?? document.body, { key: 'ArrowDown' });
  expect(document.activeElement).toBe(start);
  fireEvent.keyDown(start ?? document.body, { key: 'Delete' });
  expect(document.activeElement?.textContent).toBe('Keep it');
  fireEvent.click(screen.getByRole('button', { name: 'Keep it' }));
  fireEvent.keyDown(start ?? document.body, { key: 'Enter' });

  await waitFor(() => {
    expect(mounted.source.read().stacks).toHaveLength(1);
  });
  expect(mounted.editor.trash.getState().items.map((item) => item.top)).toEqual(['b1']);
});

test('a tall stack shows its top part and how many blocks are not shown', async () => {
  const blocks: Record<string, { name: string; next?: string }> = {};
  for (let index = 0; index < 8; index += 1) {
    blocks[`s${index}`] = { name: 'toy.step', next: index < 7 ? `s${index + 1}` : undefined };
  }
  const mounted = await mountEditor(makeToyProject(blocks, [{ top: 's0', x: 0, y: 0 }]));
  deleteBlocks(mounted.editor, 's0', false);
  fireEvent.click(screen.getByRole('button', { name: 'Trash' }));

  const picture = document.querySelector('.rbs-trash-picture');
  const shown = picture?.querySelectorAll('.rbs-block').length ?? 0;
  expect(shown).toBeLessThan(8);
  expect(picture?.textContent).toContain(`+${8 - shown} more`);
});

test('Empty trash asks in a dialog, and pressing inside it keeps the trash open', async () => {
  const { mounted } = await openTrashWithTwo();

  fireEvent.click(screen.getByRole('button', { name: 'Empty trash' }));
  const question = screen.getByRole('alertdialog', { name: 'Empty trash' });
  fireEvent.pointerDown(question);
  fireEvent.click(within(question).getByRole('button', { name: 'No, keep them' }));

  expect(screen.getByRole('region', { name: 'Trash' })).toBeTruthy();
  expect(mounted.editor.trash.getState().items).toHaveLength(2);
});

test('undoing a restore puts the item back in the trash, and redo takes it out again', async () => {
  const { mounted, items } = await openTrashWithTwo();
  fireEvent.click(within(items[1] ?? document.body).getByRole('button', { name: 'Restore' }));
  await waitFor(() => {
    expect(mounted.source.read().stacks).toHaveLength(1);
  });

  mounted.source.undo();
  await waitFor(() => {
    expect(mounted.editor.trash.getState().items.map((item) => item.top)).toEqual(['b1', 'go']);
  });

  mounted.source.redo();
  await waitFor(() => {
    expect(mounted.editor.trash.getState().items.map((item) => item.top)).toEqual(['b1']);
  });
});

test('Restore all puts every item back as one edit step, and one undo puts them all in the trash again', async () => {
  const { mounted } = await openTrashWithTwo();

  fireEvent.click(screen.getByRole('button', { name: 'Restore all' }));

  await waitFor(() => {
    expect(mounted.source.read().stacks).toHaveLength(2);
  });
  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(4);
  expect(mounted.editor.trash.getState().items).toEqual([]);
  mounted.source.undo();
  expect(mounted.source.read().stacks).toEqual([]);
  await waitFor(() => {
    expect(mounted.editor.trash.getState().items.map((item) => item.top)).toEqual(['b1', 'go']);
  });
});

test('Restore all gives items deleted from the same place each a place of their own', async () => {
  const mounted = await mountEditor(makeProject());
  deleteBlocks(mounted.editor, 'b1', false);
  const [deleted] = mounted.editor.trash.getState().items;
  if (deleted === undefined) throw new Error('The delete is not in the trash');
  mounted.editor.trash.setState({ items: [deleted, { ...deleted, top: 'b2' }] });
  fireEvent.click(screen.getByRole('button', { name: 'Trash' }));

  fireEvent.click(screen.getByRole('button', { name: 'Restore all' }));

  await waitFor(() => {
    expect(mounted.source.read().stacks).toHaveLength(3);
  });
  const places = mounted.source.read().stacks.map((stack) => `${stack.x},${stack.y}`);
  expect(new Set(places).size).toBe(3);
});

test('a double click on Restore puts the item back only once', async () => {
  const { mounted, items } = await openTrashWithTwo();
  const restore = within(items[0] ?? document.body).getByRole('button', { name: 'Restore' });

  fireEvent.click(restore);
  fireEvent.click(restore);

  await waitFor(() => {
    expect(mounted.source.read().stacks).toHaveLength(1);
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(mounted.source.read().stacks).toHaveLength(1);
});

test('a double click on Restore all puts every item back only once', async () => {
  const { mounted } = await openTrashWithTwo();
  const restoreAllButton = screen.getByRole('button', { name: 'Restore all' });

  fireEvent.click(restoreAllButton);
  fireEvent.click(restoreAllButton);

  await waitFor(() => {
    expect(mounted.source.read().stacks).toHaveLength(2);
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(mounted.source.read().stacks).toHaveLength(2);
});

test('with one item, the trash offers only its own Restore and Delete forever, not Restore all or Empty trash', async () => {
  const mounted = await mountEditor(makeProject());
  deleteBlocks(mounted.editor, 'b1', false);

  fireEvent.click(screen.getByRole('button', { name: 'Trash' }));

  expect(screen.getByRole('button', { name: 'Restore' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Restore all' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Empty trash' })).toBeNull();
});

test('redoing a delete puts its item back in the trash', async () => {
  const { mounted } = await openTrashWithTwo();

  mounted.source.undo();
  await waitFor(() => {
    expect(mounted.editor.trash.getState().items.map((item) => item.top)).toEqual(['go']);
  });
  mounted.source.redo();

  await waitFor(() => {
    const tops = mounted.editor.trash.getState().items.map((item) => item.top);
    expect(tops.toSorted()).toEqual(['b1', 'go']);
  });
});

test('deleting more than 100 stacks at once keeps every one in the trash, and Restore all can be undone', async () => {
  const names = [...Array(120).keys()].map((index) => `s${index}`);
  const blocks = Object.fromEntries(names.map((name) => [name, { name: 'toy.stop' }]));
  const stacks = names.map((top, index) => ({ top, x: 0, y: index * 60 }));
  const mounted = await mountEditor(makeToyProject(blocks, stacks));

  act(() => {
    deleteSelection(mounted.editor, names);
  });
  expect(mounted.editor.trash.getState().items).toHaveLength(120);
  await act(() => restoreAll(mounted.editor.trash, mounted.editor));
  mounted.source.undo();

  await waitFor(() => {
    expect(mounted.editor.trash.getState().items).toHaveLength(120);
  });
});

test('undoing a delete leaves an older item from the same example in the trash', async () => {
  const mounted = await mountEditor(makeProject());
  deleteBlocks(mounted.editor, 'b1', false);
  const [newer] = mounted.editor.trash.getState().items;
  if (newer === undefined) throw new Error('The trash is empty');
  // The example opened again has the same ids, so its delete makes a second item with the same top.
  mounted.editor.trash.setState({
    items: [newer, { ...newer, deletedAt: newer.deletedAt - MINUTE_MS }],
  });

  mounted.source.undo();

  await waitFor(() => {
    const left = mounted.editor.trash.getState().items;
    expect(left.map((item) => item.deletedAt)).toEqual([newer.deletedAt - MINUTE_MS]);
  });
});
