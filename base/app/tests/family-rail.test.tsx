// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import type { PaletteGroup } from '../src/palette-list';
import { FamilyRail } from '../src/window/rail/FamilyRail';
import type { SidePanelView } from '../src/window/rail/side-panel-view';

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
  toggled: SidePanelView[];
  shown: number;
};

function showRail(options: { isOpen?: boolean; view?: SidePanelView; current?: string } = {}) {
  const noted: Shown = { chosen: [], toggled: [], shown: 0 };
  render(
    <FamilyRail
      groups={GROUPS}
      currentPalette={options.current}
      view={options.view ?? 'blocks'}
      isOpen={options.isOpen ?? true}
      findText={findText}
      choosePalette={(palette) => noted.chosen.push(palette)}
      toggleView={(view) => noted.toggled.push(view)}
      showPanel={() => {
        noted.shown += 1;
      }}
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

test('the palette at the top of the side panel is marked as the current one', () => {
  showRail({ current: 'toy.sums' });

  expect(screen.getByRole('button', { name: 'Sums' }).getAttribute('aria-current')).toBe('true');
  expect(screen.getByRole('button', { name: 'Moves' }).hasAttribute('aria-current')).toBe(false);
});

test('Tools and Add sit at the foot of the rail, and the one the panel shows is pressed', () => {
  const noted = showRail({ view: 'tools' });
  const buttons = within(rail()).getAllByRole('button');

  expect(buttons.slice(-2).map((button) => button.textContent)).toEqual(['Tools', 'Add']);
  expect(screen.getByRole('button', { name: 'Tools' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('button', { name: 'Add' }).getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(noted.toggled).toEqual(['add']);
});

test('while the side panel is hidden, a button at the top of the rail shows it again', () => {
  const noted = showRail({ isOpen: false, view: 'tools' });

  const showButton = screen.getByRole('button', { name: 'Show the side panel' });
  expect(within(rail()).getAllByRole('button')[0]).toBe(showButton);
  expect(screen.getByRole('button', { name: 'Tools' }).getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(showButton);
  expect(noted.shown).toBe(1);
});

test('while the side panel shows, the rail has no show button', () => {
  showRail();

  expect(screen.queryByRole('button', { name: 'Show the side panel' })).toBeNull();
});
