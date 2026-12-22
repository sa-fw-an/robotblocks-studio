// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import type { PaletteGroup } from '../src/palette-list';
import { FamilyRail } from '../src/window/rail/FamilyRail';

afterEach(cleanup);

const findText = makeFindText({}, english);

const GROUPS: PaletteGroup[] = [
  {
    plugin: 'toy',
    title: 'Toys',
    palettes: [
      {
        fullName: 'toy.moves',
        title: 'Moves',
        colorName: 'toy.moves',
        icon: undefined,
        entries: [],
      },
      { fullName: 'toy.sums', title: 'Sums', colorName: 'toy.sums', icon: undefined, entries: [] },
    ],
  },
  {
    plugin: 'sea',
    title: 'Sea',
    palettes: [
      {
        fullName: 'sea.waves',
        title: 'Waves',
        colorName: 'sea.waves',
        icon: undefined,
        entries: [],
      },
    ],
  },
];

type Shown = {
  chosen: string[];
  toolsShown: number;
  panelShown: number;
};

function showRail(options: { isHidden?: boolean } = {}) {
  const noted: Shown = { chosen: [], toolsShown: 0, panelShown: 0 };
  render(
    <FamilyRail
      groups={GROUPS}
      isHidden={options.isHidden ?? false}
      findText={findText}
      choosePalette={(palette) => noted.chosen.push(palette)}
      showTools={() => {
        noted.toolsShown += 1;
      }}
      showPanel={() => {
        noted.panelShown += 1;
      }}
      addButton={<button type="button">{findText('window.rail.add')}</button>}
    />,
  );
  return noted;
}

function rail(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Palettes and tools' });
}

test('the rail has a button per palette, grouped by plugin, in each palette’s colour', () => {
  showRail();

  const toys = within(rail()).getByRole('group', { name: 'Toys' });
  expect(
    within(toys)
      .getAllByRole('button')
      .map((button) => button.textContent),
  ).toEqual(['Moves', 'Sums']);
  expect(within(rail()).getByRole('group', { name: 'Sea' }).textContent).toBe('Waves');
  const sums = within(toys).getByRole('button', { name: 'Sums' });
  const tile = sums.querySelector('.rbs-palette-tile');
  expect(tile?.getAttribute('style')).toContain('var(--block-toy-sums-fill)');
});

test('pressing a palette asks the side panel to show it', () => {
  const noted = showRail();

  fireEvent.click(within(rail()).getByRole('button', { name: 'Waves' }));

  expect(noted.chosen).toEqual(['sea.waves']);
});

test('Tools and Add sit at the foot of the rail, and Tools asks for the tools list', () => {
  const noted = showRail();
  const buttons = within(rail()).getAllByRole('button');

  expect(buttons.slice(-2).map((button) => button.textContent)).toEqual(['Tools', 'Add']);
  fireEvent.click(screen.getByRole('button', { name: 'Tools' }));
  expect(noted.toolsShown).toBe(1);
});

test('a button at the top of the rail shows the side panel again', () => {
  const noted = showRail();

  const showButton = screen.getByRole('button', { name: 'Show the side panel' });
  expect(within(rail()).getAllByRole('button')[0]).toBe(showButton);
  fireEvent.click(showButton);
  expect(noted.panelShown).toBe(1);
});

test('a hidden rail is out of sight and no longer a space F6 goes to', () => {
  showRail({ isHidden: true });

  expect(rail().dataset.closed).toBe('true');
  expect(rail().hasAttribute('data-space')).toBe(false);
});
