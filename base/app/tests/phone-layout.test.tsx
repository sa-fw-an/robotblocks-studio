// @vitest-environment happy-dom
import { act, cleanup, fireEvent, renderHook, screen, within } from '@testing-library/react';
import { useContext } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { BlocksLinkContext } from '../src/window/rail/blocks-link';
import { usePhoneView } from '../src/window/use-phone-view';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES, Words } from './sea-pieces';
import { fakePhoneScreen, matchOnly } from './window-fakes';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function windowRoot(): HTMLElement {
  const root = document.querySelector<HTMLElement>('.rbs-window');
  if (root === null) throw new Error('The window is not drawn');
  return root;
}

const NET_TOOL = {
  name: 'net',
  title: 'sea.net',
  icon: 'grid',
  view: () => null,
  minWidth: 200,
  minHeight: 120,
};

function bottomBar(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Views' });
}

test('on a phone there is one bottom bar with Palettes, then the Blocks, Stage and Tools tabs, and no rail', async () => {
  fakePhoneScreen();

  await showWindow();

  const tabs = within(bottomBar()).getAllByRole('tab');
  expect(tabs.map((tab) => tab.textContent)).toEqual(['Blocks', 'Stage', 'Tools']);
  expect(within(bottomBar()).getByRole('button', { name: 'Palettes' })).toBeTruthy();
  expect(screen.queryByRole('navigation', { name: 'Palettes and tools' })).toBeNull();
  expect(screen.queryByText('Works best on a bigger screen')).toBeNull();
});

test('a tab shows its own area, one at a time', async () => {
  fakePhoneScreen();
  await showWindow();

  fireEvent.click(screen.getByRole('tab', { name: 'Stage' }));

  expect(windowRoot().dataset.phoneView).toBe('stage');
  expect(screen.getByRole('tab', { name: 'Stage' }).getAttribute('aria-selected')).toBe('true');
});

test('Skip to stage opens the Stage tab', async () => {
  fakePhoneScreen();
  await showWindow();

  fireEvent.click(screen.getByText('Skip to stage'));

  expect(windowRoot().dataset.phoneView).toBe('stage');
  expect(document.activeElement?.id).toBe('rbs-stage');
});

test('the Palettes button opens the drawer over the blocks', async () => {
  fakePhoneScreen();
  await showWindow();
  fireEvent.click(screen.getByRole('tab', { name: 'Tools' }));

  fireEvent.click(screen.getByRole('button', { name: 'Palettes' }));

  expect(windowRoot().dataset.palettes).toBe('open');
  expect(windowRoot().dataset.phoneView).toBe('blocks');
  expect(screen.getByRole('button', { name: 'Palettes' }).getAttribute('aria-expanded')).toBe(
    'true',
  );
});

test('the palette drawer slides away as soon as a drag starts', () => {
  const { result, rerender } = renderHook(({ isDragging }) => usePhoneView(isDragging), {
    initialProps: { isDragging: false },
  });
  act(() => {
    result.current.togglePalettes();
  });
  expect(result.current.isPaletteOpen).toBe(true);

  rerender({ isDragging: true });

  expect(result.current.isPaletteOpen).toBe(false);
});

// Stands in for a palette block: a tap tells the window that blocks were added.
function PaletteBlock() {
  const link = useContext(BlocksLinkContext);
  return (
    <button type="button" onClick={link?.tellBlocksAdded}>
      <Words text="wave" />
    </button>
  );
}

test('the palette drawer slides away once a tap has added blocks, so they show', async () => {
  fakePhoneScreen();
  await showWindow({ palettes: <PaletteBlock /> });
  fireEvent.click(screen.getByRole('button', { name: 'Palettes' }));
  expect(windowRoot().dataset.palettes).toBe('open');

  fireEvent.click(screen.getByRole('button', { name: 'wave' }));

  expect(windowRoot().dataset.palettes).not.toBe('open');
});

test('on a phone the status items show in the Tools tab, not in a second bottom bar', async () => {
  fakePhoneScreen();

  await showWindow();

  const tools = screen.getByRole('complementary', { name: 'Tools' });
  expect(within(tools).getByRole('contentinfo', { name: 'Status' })).toBeTruthy();
});

test('on a phone the Tools tab lists the tools, and picking one opens it', async () => {
  fakePhoneScreen();
  await showWindow({ contents: { ...SEA_WITH_PIECES, tools: [NET_TOOL] } });
  fireEvent.click(screen.getByRole('tab', { name: 'Tools' }));

  const tools = screen.getByRole('complementary', { name: 'Tools' });
  fireEvent.click(within(tools).getByRole('button', { name: 'Net' }));

  expect(screen.getByRole('dialog', { name: 'Net' })).toBeTruthy();
});

test('on a phone with no tools, the Tools tab offers to turn some on in Settings › Blocks and tools', async () => {
  fakePhoneScreen();
  await showWindow();
  fireEvent.click(screen.getByRole('tab', { name: 'Tools' }));

  const tools = screen.getByRole('complementary', { name: 'Tools' });
  fireEvent.click(within(tools).getByRole('button', { name: 'Turn on tools' }));

  const settings = screen.getByRole('dialog', { name: 'Settings' });
  expect(
    within(settings).getByRole('heading', { name: 'Blocks and tools', level: 3 }),
  ).toBeTruthy();
});

test('on a phone "Show me" in the Tools tab switches to the Blocks tab', async () => {
  fakePhoneScreen();
  await showWindow();
  fireEvent.click(screen.getByRole('tab', { name: 'Tools' }));

  fireEvent.click(screen.getByRole('button', { name: 'Problem in swim — Show me' }));

  expect(windowRoot().dataset.phoneView).toBe('blocks');
});

test('on a phone the stage fills its tab: it has no minimize button and is remembered for phones', async () => {
  fakePhoneScreen();
  const shown = await showWindow();

  fireEvent.click(screen.getByRole('button', { name: 'Maximize the stage' }));

  expect(screen.queryByRole('button', { name: 'Minimize the stage' })).toBeNull();
  expect(shown.written.findLast(([name]) => name === 'app.stageCard.phone')?.[1]).toEqual({
    mode: 'full',
  });
});

test('on a laptop there is no bottom bar, and the status bar sits at the bottom', async () => {
  matchOnly([]);

  await showWindow();

  expect(screen.queryByRole('navigation', { name: 'Views' })).toBeNull();
  expect(windowRoot().dataset.phoneView).toBeUndefined();
  const parts = windowRoot().querySelector('.rbs-window-parts');
  expect(parts?.lastElementChild?.getAttribute('aria-label')).toBe('Status');
});
