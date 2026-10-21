import type { Registry } from '@rbs/kernel';
import type { ReactNode } from 'react';
import { listPieces } from './piece-order';
import type { PlacedPiece } from './piece-order';
import { PieceTabs } from './PieceTabs';
import type { PieceParts } from './PieceView';

type StageCardProps = { pieces: PlacedPiece[]; parts: PieceParts };

// The stage card floats over the workspace; with no stage piece it is not shown (09 §3.2, §3.3).
function StageCard({ pieces, parts }: StageCardProps): ReactNode {
  if (pieces.length === 0) return null;
  const label = parts.findText('window.spaces.stage');
  return (
    <section id="rbs-stage" className="rbs-stage-card" aria-label={label} data-space tabIndex={-1}>
      <h2 className="rbs-stage-title">{label}</h2>
      <PieceTabs pieces={pieces} parts={parts} label={label} />
    </section>
  );
}

function SidePanels({ pieces, parts }: StageCardProps): ReactNode {
  if (pieces.length === 0) return null;
  const label = parts.findText('window.spaces.panels');
  return (
    <aside className="rbs-side-panels" aria-label={label} data-space tabIndex={-1}>
      <PieceTabs pieces={pieces} parts={parts} label={label} />
    </aside>
  );
}

type WindowMiddleProps = {
  registry: Pick<Registry, 'pieces'>;
  parts: PieceParts;
  palettes: ReactNode;
  workspace: ReactNode;
};

/** The palette bar, the workspace with the stage card over it, and the side panels (09 §3). */
export function WindowMiddle({
  registry,
  parts,
  palettes,
  workspace,
}: WindowMiddleProps): ReactNode {
  const { findText } = parts;
  return (
    <div className="rbs-middle">
      <section
        className="rbs-palette-bar"
        aria-label={findText('window.spaces.palettes')}
        data-space
        tabIndex={-1}
      >
        {palettes}
      </section>
      <main
        id="rbs-workspace"
        className="rbs-workspace"
        aria-label={findText('window.spaces.workspace')}
        data-space
        tabIndex={-1}
      >
        {workspace}
        <StageCard pieces={listPieces(registry, 'stage')} parts={parts} />
      </main>
      <SidePanels pieces={listPieces(registry, 'side.panels')} parts={parts} />
    </div>
  );
}
