// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import type {
  PieceButtonState,
  PluginApi,
  PluginContents,
  ProjectMenuItemDefinition,
} from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';

afterEach(cleanup);

function diveItem(dive: (api: PluginApi) => void, icon?: string): ProjectMenuItemDefinition {
  return { name: 'dive', label: 'sea.crab', help: 'sea.harbour', icon, act: dive };
}

const NET = {
  name: 'net',
  title: 'sea.net',
  icon: 'grid',
  view: () => null,
  minWidth: 200,
  minHeight: 120,
};

function openMenu(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: /, project menu$/ }));
  return screen.getByRole('dialog', { name: 'Project' });
}

function crabItem(menu: HTMLElement): HTMLElement {
  return within(menu).getByRole('button', { name: /^Crab/ });
}

async function showWithItem(item: ProjectMenuItemDefinition, more: Partial<PluginContents> = {}) {
  return showWindow({ contents: { ...SEA_WITH_PIECES, ...more, projectMenuItems: [item] } });
}

test("a plugin's item shows in the project menu after Examples…, with its help line", async () => {
  await showWithItem(diveItem(() => undefined));

  const names = within(openMenu())
    .getAllByRole('button')
    .filter((button) => button.classList.contains('rbs-project-menu-item'))
    .map((button) => button.textContent);

  expect(names.slice(-2)).toEqual([
    'Examples…Ready-made projects to play and change.',
    'CrabHarbour',
  ]);
});

test("a plugin's item shows the icon it names, hidden from screen readers", async () => {
  await showWithItem(diveItem(() => undefined, 'compass'));

  const icon = crabItem(openMenu()).querySelector('svg.rbs-icon-compass');

  expect(icon?.getAttribute('aria-hidden')).toBe('true');
});

test("a plugin's item closes the menu, then runs with the plugin's own api", async () => {
  const usedApis: PluginApi[] = [];
  const { kernel } = await showWithItem(diveItem((api) => usedApis.push(api)));

  fireEvent.click(crabItem(openMenu()));

  expect(usedApis).toEqual([kernel.apiFor('sea')]);
  expect(screen.queryByRole('dialog', { name: 'Project' })).toBeNull();
});

test("a plugin's item that opens a tool gives focus back to the project title once the tool closes", async () => {
  const openNet = diveItem((api) => {
    api.tools.open('net');
  });
  await showWithItem(openNet, { tools: [NET] });
  const title = screen.getByRole('button', { name: /, project menu$/ });

  fireEvent.click(crabItem(openMenu()));
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Net' }), { key: 'Escape' });

  expect(screen.queryByRole('dialog', { name: 'Net' })).toBeNull();
  expect(document.activeElement).toBe(title);
});

test("a plugin's item shows as its watchItem says: hidden, then greyed with why, and a press does nothing", async () => {
  let show: (state: PieceButtonState) => void = () => undefined;
  let stops = 0;
  const pressed: string[] = [];
  const watched: ProjectMenuItemDefinition = {
    ...diveItem(() => pressed.push('dive')),
    watchItem: (_api, tell) => {
      show = tell;
      tell({ kind: 'hidden' });
      return () => {
        stops += 1;
      };
    },
  };
  await showWithItem(watched);
  const menu = openMenu();
  expect(within(menu).queryByRole('button', { name: /^Crab/ })).toBeNull();

  act(() => {
    show({ kind: 'greyed', why: 'The sea is closed.' });
  });
  const crab = crabItem(menu);
  fireEvent.click(crab);

  expect(crab.getAttribute('aria-disabled')).toBe('true');
  expect(crab.textContent).toBe('CrabThe sea is closed.');
  expect(pressed).toEqual([]);
  fireEvent.keyDown(menu, { key: 'Escape' });
  expect(stops).toBe(1);
});
