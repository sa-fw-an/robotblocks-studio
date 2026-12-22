import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { FindText } from '../../find-text';
import type { PaletteGroup, PaletteLook } from '../../palette-list';
import { PaletteTile } from './PaletteTile';
import './rail.css';

type FamilyRailProps = {
  groups: PaletteGroup[];
  // While the side panel is open the rail is out of sight, as the panel lists the same palettes.
  isHidden: boolean;
  findText: FindText;
  choosePalette: (palette: string) => void;
  showTools: () => void;
  showPanel: () => void;
  // The Add button, with the menu it opens. The side panel has it while the rail is hidden.
  addButton: ReactNode;
};

type PaletteButtonProps = { palette: PaletteLook; choose: () => void };

function PaletteButton({ palette, choose }: PaletteButtonProps): ReactNode {
  return (
    <button type="button" className="rbs-rail-item" onClick={choose}>
      <PaletteTile icon={palette.icon} colorName={palette.colorName} />
      <span className="rbs-rail-words">{palette.title}</span>
    </button>
  );
}

// Each plugin's palettes sit together, with a small gap before the next plugin's.
function PaletteGroups(props: FamilyRailProps): ReactNode {
  return (
    <div className="rbs-rail-palettes">
      {props.groups.map((group) => (
        <div key={group.plugin} role="group" aria-label={group.title} className="rbs-rail-group">
          {group.palettes.map((palette) => (
            <PaletteButton
              key={palette.fullName}
              palette={palette}
              choose={() => {
                props.choosePalette(palette.fullName);
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** The rail at the window's start edge while the side panel is hidden: a button that shows the panel again, one per
    palette, with its icon in its colour, then Tools and Add at the foot. A palette and Tools open the side panel. */
export function FamilyRail(props: FamilyRailProps): ReactNode {
  const { findText, isHidden } = props;
  return (
    <nav
      id="rbs-rail"
      className="rbs-rail"
      aria-label={findText('window.rail.label')}
      // A hidden rail is not a space F6 can go to.
      data-space={isHidden ? undefined : ''}
      data-closed={isHidden ? 'true' : undefined}
      tabIndex={-1}
    >
      <button
        type="button"
        className="rbs-icon-button rbs-rail-show"
        aria-label={findText('window.rail.showPanel')}
        data-tip={findText('window.rail.showPanel')}
        data-rail-button="showPanel"
        onClick={props.showPanel}
      >
        <Icon name="panelOpen" />
      </button>
      <PaletteGroups {...props} />
      <div className="rbs-rail-views">
        <button type="button" className="rbs-rail-item" onClick={props.showTools}>
          <Icon name="toolGrid" />
          <span className="rbs-rail-words">{findText('window.rail.tools')}</span>
        </button>
        {props.addButton}
      </div>
    </nav>
  );
}
