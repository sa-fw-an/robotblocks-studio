import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import type { FindText } from '../../find-text';
import type { PaletteGroup, PaletteLook } from '../../palette-list';
import { PaletteTile } from './PaletteTile';
import type { SidePanelView } from './side-panel-view';
import './rail.css';

type FamilyRailProps = {
  groups: PaletteGroup[];
  // The palette at the top of the side panel now, marked in the rail; undefined while no blocks show.
  currentPalette: string | undefined;
  view: SidePanelView;
  isOpen: boolean;
  findText: FindText;
  choosePalette: (palette: string) => void;
  toggleView: (view: SidePanelView) => void;
  showPanel: () => void;
};

type PaletteButtonProps = { palette: PaletteLook; isCurrent: boolean; choose: () => void };

function PaletteButton({ palette, isCurrent, choose }: PaletteButtonProps): ReactNode {
  return (
    <button
      type="button"
      className="rbs-rail-item"
      aria-current={isCurrent ? 'true' : undefined}
      onClick={choose}
    >
      <PaletteTile icon={palette.icon} colorName={palette.colorName} />
      <span className="rbs-rail-words">{palette.title}</span>
    </button>
  );
}

type ViewButtonProps = {
  icon: IconName;
  words: string;
  isPressed: boolean;
  press: () => void;
};

function ViewButton({ icon, words, isPressed, press }: ViewButtonProps): ReactNode {
  return (
    <button type="button" className="rbs-rail-item" aria-pressed={isPressed} onClick={press}>
      <Icon name={icon} />
      <span className="rbs-rail-words">{words}</span>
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
              isCurrent={palette.fullName === props.currentPalette}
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

/** The rail at the window's start edge: a button per palette, with its icon in its colour, then Tools and Add at the foot.
    Each opens the side panel; while the panel is hidden, a button at the top shows it again. */
export function FamilyRail(props: FamilyRailProps): ReactNode {
  const { findText, isOpen, view } = props;
  return (
    <nav className="rbs-rail" aria-label={findText('window.rail.label')} data-space tabIndex={-1}>
      {!isOpen && (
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
      )}
      <PaletteGroups {...props} />
      <div className="rbs-rail-views">
        <ViewButton
          icon="toolGrid"
          words={findText('window.rail.tools')}
          isPressed={isOpen && view === 'tools'}
          press={() => {
            props.toggleView('tools');
          }}
        />
        <ViewButton
          icon="plus"
          words={findText('window.rail.add')}
          isPressed={isOpen && view === 'add'}
          press={() => {
            props.toggleView('add');
          }}
        />
      </div>
    </nav>
  );
}
