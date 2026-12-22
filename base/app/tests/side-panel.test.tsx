// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import { SidePanel } from '../src/window/rail/SidePanel';
import { makeMemorySettings } from './editor-mount';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const WITH_A_TOOL = {
  ...SEA_WITH_PIECES,
  tools: [{ name: 'net', title: 'sea.net', view: () => null, minWidth: 100, minHeight: 100 }],
};

function panel(): HTMLElement {
  return screen.getByRole('region', { name: 'Side panel' });
}

function rail(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Palettes and tools' });
}

test('the rail’s Tools button shows the tools list in the side panel, remembered for this user', async () => {
  const { written } = await showWindow({ contents: WITH_A_TOOL });

  fireEvent.click(within(rail()).getByRole('button', { name: 'Tools' }));

  expect(within(panel()).getByRole('heading', { name: 'Tools' })).toBeTruthy();
  expect(within(panel()).getByRole('button', { name: /Net/ })).toBeTruthy();
  expect(written).toContainEqual(['app.sidePanel', 'tools']);
});

test('picking a tool in the side panel opens its window', async () => {
  const shown = await showWindow({ contents: WITH_A_TOOL, stored: { 'app.sidePanel': 'tools' } });

  fireEvent.click(within(panel()).getByRole('button', { name: /Net/ }));

  expect(shown.toolStore.read().map((open) => open.tool)).toEqual(['sea.net']);
});

test('Turn on tools in the Tools panel opens Settings at Blocks and tools, scrolled to the Tools group', async () => {
  const scrolledTo: Element[] = [];
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
    scrolledTo.push(this);
  });
  await showWindow({ stored: { 'app.sidePanel': 'tools' } });

  fireEvent.click(within(panel()).getByRole('button', { name: 'Turn on tools' }));

  const settings = screen.getByRole('dialog', { name: 'Settings' });
  expect(
    within(settings).getByRole('heading', { name: 'Blocks and tools', level: 3 }),
  ).toBeTruthy();
  expect(scrolledTo.map((element) => element.getAttribute('data-plugin-group'))).toEqual(['tools']);
});

test('pressing Tools again while the tools show hides the side panel', async () => {
  await showWindow({ stored: { 'app.sidePanel': 'tools' } });

  fireEvent.click(within(rail()).getByRole('button', { name: 'Tools' }));

  expect(panel().dataset.closed).toBe('true');
});

test('the blocks stay drawn, out of sight, while another view shows', async () => {
  await showWindow({ stored: { 'app.sidePanel': 'moreTools' } });

  expect(within(panel()).getByRole('heading', { name: 'More tools' })).toBeTruthy();
  const blocks = panel().querySelector<HTMLElement>('.rbs-palette-scroll');
  expect(blocks?.hidden).toBe(true);
  expect(blocks?.textContent).toBe('palettes');
});

test("a plugin's api.tools.showPalette brings the blocks back to the side panel", async () => {
  const shown = await showWindow({ stored: { 'app.sidePanel': 'tools' } });

  act(() => {
    shown.kernel.apiFor('sea').tools.showPalette('sea.waves');
  });

  expect(within(panel()).getByRole('heading', { name: 'Blocks' })).toBeTruthy();
});

test("a plugin's api.tools.openSettings opens Settings at Online", async () => {
  const shown = await showWindow({});

  act(() => {
    shown.kernel.apiFor('sea').tools.openSettings();
  });

  const settings = screen.getByRole('dialog', { name: 'Settings' });
  expect(within(settings).getByRole('heading', { name: 'Online' })).toBeTruthy();
});

test('a view stored long ago that no longer exists starts on the blocks', async () => {
  await showWindow({ stored: { 'app.sidePanel': 'drawer' } });

  expect(within(panel()).getByRole('heading', { name: 'Blocks' })).toBeTruthy();
});

// Two palette rows, in a list that scrolls from y = 0. Each test places them.
function TwoPalettes() {
  return (
    <ul>
      <li data-palette="toy.moves" />
      <li data-palette="toy.sums" />
    </ul>
  );
}

function found(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`Nothing matches ${selector}`);
  return element;
}

function placeRow(palette: string, top: number): void {
  found(`[data-palette="${palette}"]`).getBoundingClientRect = () =>
    DOMRect.fromRect({ y: top, height: 40 });
}

test('scrolling the blocks tells the rail which palette is at the top', () => {
  const noted: (string | undefined)[] = [];
  render(
    <SidePanel
      palettes={<TwoPalettes />}
      panel={{
        isPhone: false,
        barLayout: 'desktop',
        isOpen: true,
        view: 'blocks',
        show: () => undefined,
        hide: () => undefined,
        toggle: () => undefined,
      }}
      userSettings={makeMemorySettings()}
      findText={makeFindText({}, english)}
      registry={{ tools: new Map(), toolGroups: new Map(), palettes: new Map() }}
      openTool={() => undefined}
      turnOnTools={() => undefined}
      pluginSwitches={{ list: [], turnOn: () => undefined, turnOff: () => undefined }}
      tellTopPalette={(palette) => noted.push(palette)}
    />,
  );
  const scroller = found('.rbs-palette-scroll');

  placeRow('toy.moves', -60);
  placeRow('toy.sums', 300);
  fireEvent.scroll(scroller);
  placeRow('toy.moves', -300);
  placeRow('toy.sums', 50);
  fireEvent.scroll(scroller);

  expect(noted).toEqual(['toy.moves', 'toy.sums']);
});
