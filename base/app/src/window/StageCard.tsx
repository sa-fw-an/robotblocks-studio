import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PlacedPiece } from './piece-order';
import { PieceView } from './PieceView';
import type { PieceParts } from './PieceView';
import { StageHeader } from './StageHeader';
import { cornerPlace, WORKSPACE_BUTTONS_ROOM } from './stage-card-place';
import type { StageCardMemory } from './stage-card-place';
import { useBrowserFullScreen } from './browser-full-screen';
import { useLayoutSize } from './layout-size';
import type { LayoutSize } from './layout-size';
import { useMediaQuery } from './use-media-query';
import { useStageModes } from './use-stage-modes';
import { useStageMemory } from './use-stage-memory';
import { useStageMoves } from './use-stage-moves';
import type { StageMoves } from './use-stage-moves';
import type { UserSettings } from './user-settings';
import './stage-card.css';

// A tablet in portrait docks the card across the top of the workspace.
const DOCKED_QUERY = '(max-width: 1023px) and (orientation: portrait)';
// Used when a stage piece gives no aspect ratio of its own.
const DEFAULT_STAGE_RATIO = 4 / 3;

type StageCardProps = {
  pieces: PlacedPiece[];
  // The plugins' buttons for the header, from the `stage.buttons` space.
  buttonPieces: PlacedPiece[];
  parts: PieceParts;
  userSettings: UserSettings;
};

// The ratio is a CSS variable, so the card and the full-screen letterbox both keep it.
// The card's CSS keeps it above the workspace buttons too.
type CardStyle = CSSProperties & { '--rbs-stage-ratio': number; '--rbs-buttons-room': string };

// Dragged, the window follows the pointer; otherwise it sits in its corner.
function cardStyle(ratio: number, moves: StageMoves | undefined): CardStyle {
  const shape = { '--rbs-stage-ratio': ratio, '--rbs-buttons-room': `${WORKSPACE_BUTTONS_ROOM}px` };
  if (moves === undefined) return shape;
  const { livePlace, width } = moves;
  if (livePlace !== undefined) {
    const { x, y } = livePlace;
    return { ...shape, left: x, top: y, right: 'auto', bottom: 'auto', width: livePlace.width };
  }
  return { ...shape, ...cornerPlace(moves.corner), width };
}

// The piece stays on the page while the window is minimized, so its drawing is kept.
function StageBody({ chosen, parts }: { chosen: PlacedPiece; parts: PieceParts }): ReactNode {
  return (
    <div className="rbs-stage-body">
      <div className="rbs-stage-frame" data-rbs-target={chosen.fullName}>
        <PieceView placed={chosen} parts={parts} />
      </div>
    </div>
  );
}

type ShownCardProps = StageCardProps & {
  chosen: PlacedPiece;
  memory: StageCardMemory;
  remember: (next: StageCardMemory) => void;
  size: LayoutSize;
  // Docked on a portrait tablet, or filling the Stage tab on a phone: it can't move.
  isFixed: boolean;
  // On a phone the stage has its own tab, so there is no tray to minimize it to.
  canMinimize: boolean;
};

function ShownCard(props: ShownCardProps): ReactNode {
  const { chosen, parts, memory, remember } = props;
  const [card, setCard] = useState<HTMLElement | null>(null);
  const ratio = chosen.piece.aspectRatio ?? DEFAULT_STAGE_RATIO;
  const moves = useStageMoves({ card, memory, remember, ratio });
  const modes = useStageModes(card, memory, remember);
  useBrowserFullScreen({
    ...props,
    leave: () => {
      modes.changeMode('card');
    },
  });
  const isMovable = memory.mode === 'card' && !props.isFixed;
  const isMinimized = memory.mode === 'minimized';
  return (
    <section
      ref={setCard}
      id="rbs-stage"
      className="rbs-card rbs-stage-card"
      data-rbs-target="stage"
      data-mode={memory.mode}
      data-corner={isMovable ? moves.corner : undefined}
      // A failed block behind the window counts as out of view. Full screen and a phone's Stage tab hide all blocks.
      data-covers-blocks={memory.mode === 'card' && props.canMinimize ? '' : undefined}
      aria-label={parts.findText('window.spaces.stage')}
      data-space={isMinimized ? undefined : ''}
      tabIndex={-1}
      data-minimized={isMinimized || undefined}
      inert={isMinimized}
      style={cardStyle(ratio, isMovable ? moves : undefined)}
      onKeyDown={modes.leaveOnEscape}
    >
      <StageHeader {...props} isMovable={isMovable} moves={moves} modes={modes} />
      <StageBody chosen={chosen} parts={parts} />
      {isMovable && (
        <div className="rbs-card-resize" aria-hidden="true" onPointerDown={moves.followResize} />
      )}
    </section>
  );
}

/** The stage window: the stage piece in a window over the workspace that snaps to a corner, resizes, fills the
    screen or minimizes to the tray. */
export function StageCard(props: StageCardProps): ReactNode {
  const size = useLayoutSize();
  const isDocked = useMediaQuery(DOCKED_QUERY);
  const [memory, remember] = useStageMemory(props.userSettings, size);
  // The stage piece with the lowest order shows. With no stage piece the card is not shown.
  const chosen = props.pieces[0];
  if (chosen === undefined) return null;
  return (
    <ShownCard
      {...props}
      chosen={chosen}
      memory={memory}
      remember={remember}
      size={size}
      isFixed={isDocked || size === 'phone'}
      canMinimize={size !== 'phone'}
    />
  );
}
