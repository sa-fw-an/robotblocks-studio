// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';

afterEach(cleanup);

const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 } },
  },
  [{ top: 'go', x: 0, y: 0 }],
);

function openMenu(name: string): void {
  fireEvent.contextMenu(findBlock(name), { clientX: 10, clientY: 10 });
}

test("a plugin's item shows only in the menu of the block it names", async () => {
  await mountEditor(project);

  openMenu('step 1');

  expect(screen.queryByRole('menuitemcheckbox', { name: 'Hush' })).toBeNull();
});

test("choosing a plugin's item applies its edit step, which undo takes back", async () => {
  const mounted = await mountEditor(project);

  openMenu('start');
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Hush' }));

  expect(mounted.source.read().pluginData.toy).toBe('go');
  mounted.source.undo();
  expect(mounted.source.read().pluginData.toy).toBeUndefined();
});

test("a plugin's item is ticked while its check says so", async () => {
  await mountEditor({ ...project, pluginData: { toy: 'go' } });

  openMenu('start');

  const item = screen.getByRole('menuitemcheckbox', { name: 'Hush' });
  expect(item.getAttribute('aria-checked')).toBe('true');
  expect(item.querySelector('svg.rbs-icon-check')).not.toBeNull();
});
