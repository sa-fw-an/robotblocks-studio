import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import { OneBlock, forwardBlock } from './block-pictures';
import { Menu, word } from './window-parts';
import type { Find, PictureRow } from './window-parts';

// Pictures of the workspace, its menus, Settings and the keyboard.

// The block menu's rows for the last block of a Start stack, in the block editor's order and with its icons.
const BLOCK_MENU: PictureRow[] = [
  { icon: 'help', words: 'help' },
  { icon: 'play', words: 'playFromHere' },
  { icon: 'loop', words: 'loopThisPart' },
  { icon: 'duplicate', words: 'duplicate' },
  { icon: 'copy', words: 'copy' },
  { icon: 'trash', words: 'delete' },
  { icon: 'bookmark', words: 'saveToMyBlocks' },
];

/** `forward 100` with its block menu open beside it, one row lit, or none. */
export function BlockMenu({ find, lit }: { find: Find; lit?: string }): ReactNode {
  return (
    <div className="tour-row tour-block-menu">
      <OneBlock {...forwardBlock(find)} />
      <Menu find={find} rows={BLOCK_MENU} lit={lit} />
    </div>
  );
}

// The workspace menu with blocks copied and no stack collapsed yet, in the block editor's order.
const WORKSPACE_MENU: PictureRow[] = [
  { icon: 'paste', words: 'paste' },
  { icon: 'tidy', words: 'tidyUp' },
  { icon: 'rollUp', words: 'collapseAll' },
];

const WORKSPACE_BUTTONS: PictureRow[] = [
  { icon: 'select', words: 'select' },
  { icon: 'trash', words: 'trash' },
  { icon: 'showAll', words: 'showAll' },
  { icon: 'minus', words: 'zoomOut' },
  { icon: 'plus', words: 'zoomIn' },
];

/** The workspace with its own faint dot grid, its menu open, and its square buttons in the corner. */
export function WorkspacePicture({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-workspace">
      <span className="rbs-workspace-grid" />
      <Menu find={find} rows={WORKSPACE_MENU} />
      <div className="rbs-workspace-buttons">
        {WORKSPACE_BUTTONS.map((button) => (
          <button
            key={button.words}
            type="button"
            className="rbs-square-button"
            aria-label={word(find, button.words)}
          >
            <Icon name={button.icon} />
          </button>
        ))}
      </div>
    </div>
  );
}

// Settings' sections in the window's order, with the window's icons.
const SECTIONS: PictureRow[] = [
  { icon: 'slider', words: 'general' },
  { icon: 'eye', words: 'look' },
  { icon: 'puzzle', words: 'plugins' },
];

const THEMES = ['light', 'dark', 'highContrast'];

/** Settings at Look and size: its sections at the side, and the Theme row with its choices. */
export function SettingsPicture({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-row tour-small">
      <div className="rbs-settings-group tour-list">
        {SECTIONS.map((row) => (
          <button key={row.words} type="button" aria-current={row.words === 'look'}>
            <Icon name={row.icon} />
            {word(find, row.words)}
          </button>
        ))}
      </div>
      <div className="rbs-setting-row tour-setting-row">
        <span className="rbs-setting-name">{word(find, 'theme')}</span>
        <fieldset className="rbs-choice-buttons">
          {THEMES.map((theme) => (
            <label key={theme}>
              <input type="radio" name="tour-theme" checked={theme === 'light'} readOnly />
              <span>{word(find, theme)}</span>
            </label>
          ))}
        </fieldset>
      </div>
    </div>
  );
}

/** The F6 and Tab keys. */
export function KeyCaps({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-row">
      <kbd className="tour-key">{word(find, 'keyF6')}</kbd>
      <kbd className="tour-key">{word(find, 'keyTab')}</kbd>
    </div>
  );
}
