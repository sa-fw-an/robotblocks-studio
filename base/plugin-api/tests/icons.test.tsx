import { expect, test } from 'vitest';
import { isIconName } from '../src/icons';

const LIST_ICONS = [
  'folder',
  'file',
  'newFile',
  'textFile',
  'scoreFile',
  'download',
  'upload',
  'share',
  'bookmark',
  'keyboard',
  'eye',
  'compass',
  'globe',
  'help',
  'copy',
  'duplicate',
  'paste',
  'trash',
  'plus',
  'minus',
  'tidy',
  'home',
  'select',
];

const PALETTE_BAR_ICONS = ['popOut', 'dockIn', 'expandAll', 'collapseAll', 'search'];

test.each(PALETTE_BAR_ICONS)('the window has a %s icon for the palette bar', (name) => {
  expect(isIconName(name)).toBe(true);
});

test.each(LIST_ICONS)('the window has a %s icon for lists and menus', (name) => {
  expect(isIconName(name)).toBe(true);
});

test('a name that is not drawn is not an icon', () => {
  expect(isIconName('rocket')).toBe(false);
});
