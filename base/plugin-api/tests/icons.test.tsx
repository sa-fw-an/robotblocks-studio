import { expect, test } from 'vitest';
import { isIconName } from '../src/icons';

// The icons of the base's own windows, bars, lists and menus.
const WINDOW_ICONS = [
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
  'minimize',
  'panelOpen',
  'toolGrid',
  'send',
  'save',
  'saveCopy',
  'open',
  'examples',
  'export',
  'popOut',
  'dockIn',
  'expandAll',
  'collapseAll',
  'search',
  'eraser',
  'grid',
  'wrapEdges',
  'chevron',
  'record',
];

test('every icon the window uses is drawn', () => {
  expect(WINDOW_ICONS.filter((name) => !isIconName(name))).toEqual([]);
});

test('a name that is not drawn is not an icon', () => {
  expect(isIconName('rocket')).toBe(false);
});
