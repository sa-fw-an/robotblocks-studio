/** One group of shortcuts: its name and its rows, as names under `window.shortcuts` in the text files. */
export type ShortcutGroup = { name: string; rows: readonly string[] };

/** The app's one list of keyboard shortcuts, shown by Keyboard shortcuts in Help. */
export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
  {
    name: 'app',
    rows: [
      'playOrStop',
      'play',
      'altPlay',
      'escape',
      'altStop',
      'undo',
      'redo',
      'save',
      'open',
      'spaces',
      'paletteBar',
      'hideBlocks',
      'stageSize',
      'toolPlay',
      'help',
    ],
  },
  {
    name: 'editor',
    rows: [
      'upDown',
      'inside',
      'outside',
      'homeEnd',
      'stacks',
      'enter',
      'moveJustThis',
      'run',
      'delete',
      'collapse',
      'pullOut',
      'menu',
      'palettes',
      'search',
      'searchAdd',
      'pan',
      'pageUpDown',
      'bottom',
      'moveStack',
      'selectAll',
      'selectMore',
      'selectBox',
      'clipboard',
      'zoom',
      'fitAll',
    ],
  },
  { name: 'moving', rows: ['chooseSpot', 'drop', 'cancel'] },
];

/** A row's keys as key chips: "Ctrl/Cmd+Shift+Z, Ctrl+Y" gives [["Ctrl/Cmd", "Shift", "Z"], ["Ctrl", "Y"]]. */
export function splitKeys(keys: string): string[][] {
  return keys.split(', ').map((combo) => {
    // "Ctrl/Cmd+Alt++" ends with the plus key itself.
    if (!combo.endsWith('++')) return combo.split('+');
    return [...combo.slice(0, -2).split('+'), '+'];
  });
}
