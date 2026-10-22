import { useId, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { keyAsLeftToRight } from '../reading-direction';
import { PieceView } from './PieceView';
import type { PieceParts } from './PieceView';
import type { PlacedPiece } from './piece-order';

const ARROW_STEPS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };

type TabListProps = {
  pieces: PlacedPiece[];
  chosen: PlacedPiece;
  choose: (piece: PlacedPiece) => void;
  idStart: string;
  parts: PieceParts;
  label: string;
};

/** One tab per piece. Arrow keys move between tabs; Tab moves on to the shown piece (WAI-ARIA tabs pattern). */
export function TabList({
  pieces,
  chosen,
  choose,
  idStart,
  parts,
  label,
}: TabListProps): ReactNode {
  function moveWithArrows(event: KeyboardEvent): void {
    const step = ARROW_STEPS[keyAsLeftToRight(event)];
    if (step === undefined) return;
    const next = pieces[(pieces.indexOf(chosen) + step + pieces.length) % pieces.length];
    if (next === undefined) return;
    choose(next);
    document.getElementById(`${idStart}-${next.fullName}`)?.focus();
  }

  return (
    <div role="tablist" aria-label={label} className="rbs-tabs" onKeyDown={moveWithArrows}>
      {pieces.map((placed) => (
        <button
          key={placed.fullName}
          id={`${idStart}-${placed.fullName}`}
          type="button"
          role="tab"
          aria-selected={placed === chosen}
          tabIndex={placed === chosen ? 0 : -1}
          onClick={() => {
            choose(placed);
          }}
        >
          {parts.findText(placed.piece.label)}
        </button>
      ))}
    </div>
  );
}

type PieceTabsProps = { pieces: PlacedPiece[]; parts: PieceParts; label: string };

/** Pieces that share one place, like two stages: one shows at a time, the others are tabs (09 §3.2). */
export function PieceTabs({ pieces, parts, label }: PieceTabsProps): ReactNode {
  const idStart = useId();
  // The lowest order is the first tab and the default one (09 §3.2).
  const [chosenName, setChosenName] = useState(pieces[0]?.fullName);
  const chosen = pieces.find((placed) => placed.fullName === chosenName) ?? pieces[0];
  if (chosen === undefined) return null;
  if (pieces.length === 1) return <PieceView placed={chosen} parts={parts} />;
  return (
    <>
      <TabList
        pieces={pieces}
        chosen={chosen}
        choose={(placed) => {
          setChosenName(placed.fullName);
        }}
        idStart={idStart}
        parts={parts}
        label={label}
      />
      <div
        role="tabpanel"
        aria-labelledby={`${idStart}-${chosen.fullName}`}
        className="rbs-tab-panel"
      >
        <PieceView placed={chosen} parts={parts} />
      </div>
    </>
  );
}
