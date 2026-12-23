// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { PaletteGroup } from '../src/palette-list';
import { AccessProvider } from '../src/access/access-provider';
import { makeKeyboardParts } from '../src/editor/keyboard-parts';
import { PaletteBar } from '../src/editor/palette-bar';
import { BlocksLinkContext } from '../src/window/rail/blocks-link';
import type { BlocksLink } from '../src/window/rail/blocks-link';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(cleanup);

const emptyProject = makeToyProject({}, []);

function row(name: string): HTMLElement {
  const tree = screen.getByRole('tree', { name: 'Palettes' });
  return within(tree).getByRole('treeitem', { name: new RegExp(`^${name}`) });
}

// The palette bar alone, inside a window's link, as the side panel draws it.
function barInLink(mounted: MountedEditor, link: BlocksLink) {
  return (
    <AccessProvider parts={makeKeyboardParts(mounted.editor, mounted.announcer)}>
      <BlocksLinkContext value={link}>
        <PaletteBar editor={mounted.editor} userSettings={mounted.userSettings} />
      </BlocksLinkContext>
    </AccessProvider>
  );
}

function drawInLink(mounted: MountedEditor, jump: BlocksLink['jump']) {
  const told: PaletteGroup[][] = [];
  const link = {
    jump,
    showPalettes: (groups: PaletteGroup[]) => told.push(groups),
    tellBlocksAdded: () => undefined,
    openPalettes: () => undefined,
  };
  return { told, drawn: render(barInLink(mounted, link)) };
}

test('in the side panel, the palette bar tells the rail which palettes it shows', async () => {
  const mounted = await mountEditor(emptyProject);
  cleanup();

  const { told } = drawInLink(mounted, undefined);

  expect(told).toEqual([mounted.editor.palettes]);
});

test('the rail asking for a closed palette opens it and its plugin, and scrolls it to the top', async () => {
  const mounted = await mountEditor(emptyProject);
  fireEvent.click(row('Toys'));
  cleanup();
  const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');

  drawInLink(mounted, { palette: 'toy.sums' });

  expect(row('Toys').getAttribute('aria-expanded')).toBe('true');
  expect(row('Sums').getAttribute('aria-expanded')).toBe('true');
  expect(scrolled.mock.contexts).toEqual([row('Sums')]);
  scrolled.mockRestore();
});

test('the rail asking for a palette clears a search, so the whole tree is back', async () => {
  const mounted = await mountEditor(emptyProject);
  cleanup();
  const { drawn } = drawInLink(mounted, undefined);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search blocks' }), {
    target: { value: 'word' },
  });
  const link = {
    jump: { palette: 'toy.moves' },
    showPalettes: () => undefined,
    tellBlocksAdded: () => undefined,
    openPalettes: () => undefined,
  };

  drawn.rerender(barInLink(mounted, link));

  expect(screen.getByRole('searchbox', { name: 'Search blocks' })).toHaveProperty('value', '');
  expect(screen.getByRole('tree', { name: 'Palettes' })).toBeTruthy();
});

test.each(['/', 'p'])(
  'the %s key shows the side panel before the focus goes to it',
  async (key) => {
    const project = makeToyProject({ a1: { name: 'toy.stop' } }, [{ top: 'a1', x: 0, y: 0 }]);
    const mounted = await mountEditor(project);
    const openPalettes = vi.fn();
    render(
      barInLink(mounted, {
        jump: undefined,
        showPalettes: () => undefined,
        tellBlocksAdded: () => undefined,
        openPalettes,
      }),
    );

    fireEvent.keyDown(findBlock('stop'), { key });

    expect(openPalettes).toHaveBeenCalledOnce();
    expect(mounted.editor.elements.palette?.contains(document.activeElement)).toBe(true);
  },
);

test('a tap that adds a palette block tells the window, so a phone can close its drawer', async () => {
  const mounted = await mountEditor(emptyProject);
  cleanup();
  let addedCount = 0;
  const link = {
    jump: undefined,
    showPalettes: () => undefined,
    openPalettes: () => undefined,
    tellBlocksAdded: () => {
      addedCount += 1;
    },
  };
  render(barInLink(mounted, link));

  fireEvent.click(row('repeat 4'));

  expect(addedCount).toBe(1);
});
