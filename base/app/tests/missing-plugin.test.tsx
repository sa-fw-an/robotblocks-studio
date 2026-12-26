// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { descriptionOf, findBlock, mountEditor } from './editor-mount';

afterEach(cleanup);

const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'paint.splash' },
  },
  [{ top: 'go', x: 0, y: 0 }],
);

const NOT_IN_APP = "This app doesn't have this block. Delete it or use another block.";
const NEEDS_PAINT = 'This block needs the Paint plugin.';

// Runs into the grey block, with its plugin off, or with no such plugin in the app.
async function runIntoGreyBlock({ hasPaint }: { hasPaint: boolean }) {
  const turnOn = vi.fn();
  const mounted = await mountEditor(
    project,
    {},
    hasPaint ? { paint: { title: 'Paint', turnOn } } : {},
  );
  act(() => {
    mounted.run.send('run.blockFailed', { block: 'a1', code: 'missingPlugin', params: {} });
  });
  return { ...mounted, turnOn, block: findBlock('splash') };
}

test('a block whose plugin is off names the plugin, and Turn on beside it turns it on', async () => {
  const { block, turnOn, ranStacks } = await runIntoGreyBlock({ hasPaint: true });
  expect(descriptionOf(block)).toBe(NEEDS_PAINT);

  const button = within(block).getByText('Turn on');
  fireEvent.pointerDown(button);
  fireEvent.pointerUp(button);
  fireEvent.click(button);

  expect(turnOn).toHaveBeenCalledOnce();
  expect(ranStacks).toEqual([]);
  expect(document.activeElement).toBe(block);
});

test("a block this app doesn't have says to delete it, with nothing to turn on", async () => {
  const { block } = await runIntoGreyBlock({ hasPaint: false });

  expect(descriptionOf(block)).toBe(NOT_IN_APP);
  expect(within(block).queryByText('Turn on')).toBeNull();
});

test("a grey block's Help turns its plugin on too", async () => {
  const { block, editor, turnOn } = await runIntoGreyBlock({ hasPaint: true });
  act(() => {
    editor.workspace.setState({ helpBlock: 'a1' });
  });
  const help = screen.getByRole('dialog', { name: 'Help' });

  expect(help.textContent).toContain(NEEDS_PAINT);
  fireEvent.click(within(help).getByRole('button', { name: 'Turn on' }));

  expect(turnOn).toHaveBeenCalledOnce();
  expect(screen.queryByRole('dialog', { name: 'Help' })).toBeNull();
  expect(document.activeElement).toBe(block);
});

test('a block that uses a plugin that is off says which, and Help says it before its own words', async () => {
  const says = makeToyProject({ a1: { name: 'toy.say', slots: { words: 'hi' } } }, [
    { top: 'a1', x: 0, y: 0 },
  ]);
  const offPlugins = { paint: { title: 'Paint', turnOn: vi.fn() } };
  const { editor, run } = await mountEditor(says, {}, offPlugins);
  act(() => {
    run.send('run.blockFailed', { block: 'a1', code: 'needsPlugin', params: { plugin: 'paint' } });
    editor.workspace.setState({ helpBlock: 'a1' });
  });
  const block = findBlock('say hi');

  expect(descriptionOf(block)).toContain(NEEDS_PAINT);
  expect(within(block).getByText('Turn on')).toBeTruthy();
  const ownHelp = editor.findLook('toy.say')?.text.help ?? 'no help';
  expect(screen.getByRole('dialog', { name: 'Help' }).textContent).toContain(
    `${NEEDS_PAINT} ${ownHelp}`,
  );
});
