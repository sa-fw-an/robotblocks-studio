import type { ReactNode } from 'react';
import { Icon, IconButton } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { OneBlock, forwardBlock } from './block-pictures';
import { ActionList, SectionList, SettingsButtons } from './window-parts';
import type { PictureRow } from './window-parts';

// Pictures of the Settings screen, the palettes, the welcome's presets and the keyboard.

type Find = (key: string) => string;

const IGNORE = (): void => undefined;

// Settings' Project actions in the window's order, with the window's icons (09 §5).
const PROJECT_ACTIONS: PictureRow[] = [
  { icon: 'newFile', words: 'newProject' },
  { icon: 'folder', words: 'myProjects' },
  { icon: 'book', words: 'examples' },
  { icon: 'download', words: 'saveToFile' },
  { icon: 'puzzle', words: 'plugins' },
];

// A picture has room for three rows: the lit one and its neighbours.
const SHOWN_ROWS = 3;

function rowsAround(rows: PictureRow[], lit: string): PictureRow[] {
  const index = rows.findIndex((row) => row.words === lit);
  const first = Math.min(Math.max(0, index - 1), rows.length - SHOWN_ROWS);
  return rows.slice(first, first + SHOWN_ROWS);
}

/** Settings opened from its toolbar button, at its Project list, one action lit. */
export function ProjectActions({ find, lit }: { find: Find; lit: string }): ReactNode {
  return (
    <div className="tour-column">
      <SettingsButtons find={find} />
      <ActionList find={find} rows={rowsAround(PROJECT_ACTIONS, lit)} lit={lit} />
    </div>
  );
}

const APP_SECTIONS: PictureRow[] = [
  { icon: 'file', words: 'project' },
  { icon: 'slider', words: 'general' },
  { icon: 'eye', words: 'look' },
];

/** Settings opened from its toolbar button, at one of its sections. */
export function SettingsSection({ find, lit }: { find: Find; lit: string }): ReactNode {
  return (
    <div className="tour-column">
      <SettingsButtons find={find} />
      <SectionList find={find} rows={APP_SECTIONS} lit={lit} />
    </div>
  );
}

// The palettes' icons and block colours, as their plugins give them.
const PALETTES: { name: string; icon: IconName; colorName: string }[] = [
  { name: 'flow', icon: 'loop', colorName: 'logic.flow' },
  { name: 'action', icon: 'bolt', colorName: 'logic.action' },
  { name: 'graphics', icon: 'curve', colorName: 'turtle.graphics' },
];

function PaletteRows({ find }: { find: Find }): ReactNode {
  return PALETTES.map((palette) => {
    const colors = palette.colorName.replace('.', '-');
    const style = {
      background: `var(--block-${colors}-fill)`,
      borderColor: `var(--block-${colors}-stroke)`,
    };
    return (
      <span key={palette.name} className="tour-palette-row">
        <span className="rbs-tree-swatch" style={style}>
          <Icon name={palette.icon} />
        </span>
        {find(`pictureWords.${palette.name}`)}
      </span>
    );
  });
}

/** The palette bar: its hide button and palettes, and a block dragged out of one onto the workspace. */
export function PaletteBar(props: { find: Find; isHideLit: boolean }): ReactNode {
  const { find } = props;
  const hide = (
    <IconButton icon="hidePalettes" label={find('pictureWords.hidePalettes')} onClick={IGNORE} />
  );
  return (
    <div className="tour-row">
      <div className="tour-palette-bar">
        {props.isHideLit ? <span className="tour-lit">{hide}</span> : hide}
        <PaletteRows find={find} />
      </div>
      {!props.isHideLit && <OneBlock {...forwardBlock(find)} />}
    </div>
  );
}

const PRESETS: { name: string; icon: IconName }[] = [
  { name: 'starter', icon: 'blocks' },
  { name: 'music', icon: 'quaver' },
  { name: 'art', icon: 'pen' },
  { name: 'studio', icon: 'tool' },
];

/** The presets as the welcome shows them, each with its icon; one is chosen. */
export function PresetCards({ find }: { find: Find }): ReactNode {
  return (
    <div className="rbs-welcome-choices tour-presets">
      {PRESETS.map((preset) => (
        <button
          key={preset.name}
          type="button"
          data-chosen={preset.name === 'music' ? true : undefined}
        >
          <span className="rbs-welcome-icon">
            <Icon name={preset.icon} />
          </span>
          <span className="rbs-preset-title">{find(`pictureWords.${preset.name}`)}</span>
        </button>
      ))}
    </div>
  );
}

/** The F6 and Tab keys. */
export function KeyCaps({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-row">
      <kbd className="tour-key">{find('pictureWords.keyF6')}</kbd>
      <kbd className="tour-key">{find('pictureWords.keyTab')}</kbd>
    </div>
  );
}
