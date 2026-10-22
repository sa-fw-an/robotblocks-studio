import type { Registry } from '@rbs/kernel';
import type { ReactNode } from 'react';
import { DockedTools, FloatingTools } from '../tools/ToolWindows';
import type { ToolParts } from '../tools/ToolWindows';
import { listPieces } from './piece-order';
import type { PlacedPiece } from './piece-order';
import { PaletteSpace } from './PaletteSpace';
import { PieceTabs } from './PieceTabs';
import type { PieceParts } from './PieceView';
import { StageCard } from './StageCard';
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
export function WindowMiddle({
  registry,
  parts,
  palettes,
  workspace,
  userSettings,
  phoneStatusBar,
  toolParts,
}: WindowMiddleProps): ReactNode {
  const { findText } = parts;
  return (
    <div className="rbs-middle">
      <PaletteSpace palettes={palettes} userSettings={userSettings} findText={findText} />
      <main
        id="rbs-workspace"
        className="rbs-workspace"
        data-rbs-target="workspace"
        aria-label={findText('window.spaces.workspace')}
        data-space
        tabIndex={-1}
      >
        {workspace}
        <StageCard
          pieces={listPieces(registry, 'stage')}
          parts={parts}
          userSettings={userSettings}
        />
        <FloatingTools parts={toolParts} />
      </main>
      <SidePanels
        pieces={listPieces(registry, 'side.panels')}
        parts={parts}
        phoneStatusBar={phoneStatusBar}
      />
      <DockedTools parts={toolParts} />
    </div>
  );
}
