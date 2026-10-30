import type { Registry } from '@rbs/kernel';
import type { ReactNode } from 'react';
import { DockedTools, FloatingTools } from '../tools/ToolWindows';
import type { ToolParts } from '../tools/ToolWindows';
import { listPieces } from './piece-order';
import type { PlacedPiece } from './piece-order';
import { paletteButtons } from './palette-buttons';
import { PaletteFold } from './PaletteFold';
import { PaletteSpace } from './PaletteSpace';
import { PieceTabs } from './PieceTabs';
import type { PieceParts } from './PieceView';
import { StageCard } from './StageCard';
import { usePaletteModes } from './use-palette-modes';
import type { UserSettings } from './user-settings';

type SidePanelsProps = {
  pieces: PlacedPiece[];
  parts: PieceParts;
  phoneStatusBar: ReactNode;
};

function SidePanels({ pieces, parts, phoneStatusBar }: SidePanelsProps): ReactNode {
  if (pieces.length === 0 && phoneStatusBar === undefined) return null;
  const label = parts.findText('window.spaces.panels');
  return (
    <aside
      id="rbs-side-panels"
      className="rbs-side-panels"
      data-rbs-target="side.panels"
      aria-label={label}
      data-space
      tabIndex={-1}
    >
      {pieces.length > 0 && <PieceTabs pieces={pieces} parts={parts} label={label} />}
      {phoneStatusBar}
    </aside>
  );
}

type WorkspaceSpaceProps = {
  registry: Pick<Registry, 'pieces'>;
  parts: PieceParts;
  workspace: ReactNode;
  userSettings: UserSettings;
  toolParts: ToolParts;
  // The palette bar when it floats over the blocks, or its folded header bar.
  palettes: ReactNode;
};

// The palettes come before the stage card, so F6 goes workspace, palettes, stage (09 §13.1).
function WorkspaceSpace(props: WorkspaceSpaceProps): ReactNode {
  const { parts } = props;
  return (
    <main
      id="rbs-workspace"
      className="rbs-workspace"
      data-rbs-target="workspace"
      aria-label={parts.findText('window.spaces.workspace')}
      data-space
      tabIndex={-1}
    >
      {props.workspace}
      {props.palettes}
      <StageCard
        pieces={listPieces(props.registry, 'stage')}
        parts={parts}
        userSettings={props.userSettings}
      />
      <FloatingTools parts={props.toolParts} />
    </main>
  );
}

type WindowMiddleProps = {
  registry: Pick<Registry, 'pieces'>;
  parts: PieceParts;
  palettes: ReactNode;
  workspace: ReactNode;
  userSettings: UserSettings;
  // On a phone the status items show in the Panels tab; elsewhere this is undefined (09 §4).
  phoneStatusBar: ReactNode;
  toolParts: ToolParts;
};

/** The palette bar, the workspace with the stage card over it, and the side panels (09 §3). */
export function WindowMiddle(props: WindowMiddleProps): ReactNode {
  const { parts, palettes, userSettings } = props;
  const { findText } = parts;
  const paletteModes = usePaletteModes(userSettings);
  const buttons = paletteButtons(userSettings, findText);
  return (
    <div className="rbs-middle">
      <PaletteSpace
        palettes={palettes}
        userSettings={userSettings}
        findText={findText}
        isPhone={paletteModes.isPhone}
        isClosed={paletteModes.look === 'hidden'}
        barLayout={paletteModes.barLayout}
        buttons={[buttons.hide]}
      />
      <WorkspaceSpace
        {...props}
        palettes={
          paletteModes.look === 'hidden' && (
            <PaletteFold title={findText('window.spaces.palettes')} showButton={buttons.show} />
          )
        }
      />
      <SidePanels
        pieces={listPieces(props.registry, 'side.panels')}
        parts={parts}
        phoneStatusBar={props.phoneStatusBar}
      />
      <DockedTools parts={props.toolParts} />
    </div>
  );
}
