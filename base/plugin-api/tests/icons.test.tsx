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

const WINDOW_ICONS = [
  'minimize',
  'panelOpen',
  'toolGrid',
  'plus',
  'send',
  'save',
  'saveCopy',
  'open',
  'newFile',
  'examples',
  'export',
];

test.each(WINDOW_ICONS)('the window has a %s icon for the rail, tools and project menu', (name) => {
  expect(isIconName(name)).toBe(true);
});

const PALETTE_BAR_ICONS = ['popOut', 'dockIn', 'expandAll', 'collapseAll', 'search'];

test.each(PALETTE_BAR_ICONS)('the window has a %s icon for the palette bar', (name) => {
  expect(isIconName(name)).toBe(true);
});

test.each(LIST_ICONS)('the window has a %s icon for lists and menus', (name) => {
  expect(isIconName(name)).toBe(true);
});

test('the stage window has an eraser icon for Clear and a grid icon for Grid', () => {
  expect([isIconName('eraser'), isIconName('grid')]).toEqual([true, true]);
});

test('the stage window has a wrapEdges icon for the wrap switch', () => {
  expect(isIconName('wrapEdges')).toBe(true);
});

test('a name that is not drawn is not an icon', () => {
  expect(isIconName('rocket')).toBe(false);
});

test('the window has a chevron icon for the dropdown button', () => {
  expect(isIconName('chevron')).toBe(true);
});

test('the toolbar has a record icon for Record a live video', () => {
  expect(isIconName('record')).toBe(true);
});
