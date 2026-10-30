import { useId, useState } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { isRightToLeft } from '../reading-direction';
import type { PlacedPiece } from './piece-order';
import { PieceView } from './PieceView';
import type { PieceParts } from './PieceView';
import { StageHeader } from './StageHeader';
import { WORKSPACE_BUTTONS_ROOM } from './stage-card-place';
import type { CardPlace, StageCardMemory } from './stage-card-place';
import { useCardMoves } from './use-card-moves';
import type { PlaceChange } from './use-card-moves';
import { useLayoutSize } from './layout-size';
import { useMediaQuery } from './use-media-query';
import { useStageModes } from './use-stage-modes';
import { useStageMemory } from './use-stage-memory';
import type { UserSettings } from './user-settings';
import './stage-card.css';

// A tablet in portrait docks the card across the top of the workspace (09 §4).
const DOCKED_QUERY = '(max-width: 1023px) and (orientation: portrait)';
// Used when a stage piece gives no aspect ratio of its own.
const DEFAULT_STAGE_RATIO = 4 / 3;

type StageCardProps = { pieces: PlacedPiece[]; parts: PieceParts; userSettings: UserSettings };

// The ratio is a CSS variable, so the card and the full-screen letterbox both keep it (09 §4.1).
// The card's CSS keeps it above the workspace buttons too (09 §3.3).
type CardStyle = CSSProperties & { '--rbs-stage-ratio': number; '--rbs-buttons-room': string };

function cardStyle(ratio: number, place: CardPlace | undefined): CardStyle {
  const shape = { '--rbs-stage-ratio': ratio, '--rbs-buttons-room': `${WORKSPACE_BUTTONS_ROOM}px` };
  if (place === undefined) return shape;
  return { ...shape, left: place.x, top: place.y, width: place.width, insetInlineEnd: 'auto' };
}

type StageBodyProps = {
  chosen: PlacedPiece;
  tabId: string | undefined;
  isHidden: boolean;
  parts: PieceParts;
};

// The piece stays on the page while the card is hidden, so its drawing is kept (09 §4.1).
function StageBody({ chosen, tabId, isHidden, parts }: StageBodyProps): ReactNode {
  return (
    <div className="rbs-stage-body" hidden={isHidden}>
      <div
        className="rbs-stage-frame"
        data-rbs-target={chosen.fullName}
        role={tabId === undefined ? undefined : 'tabpanel'}
        aria-labelledby={tabId}
      >
        <PieceView placed={chosen} parts={parts} />
      </div>
    </div>
  );
}

const widenCard: PlaceChange = (start, moveX) => ({ ...start, width: start.width + moveX });
// Right to left, the handle sits in the bottom-left corner, so the card grows to the left (09 §9.5).
const widenCardLeftwards: PlaceChange = (start, moveX) => ({
  ...start,
  x: start.x + moveX,
  width: start.width - moveX,
});

type ResizeHandleProps = {
  followPointer: (event: PointerEvent<HTMLElement>, change: PlaceChange) => void;
};

// Pointer only: with the keyboard, Shift and arrow keys on the title resize the card (09 §4.1).
function ResizeHandle({ followPointer }: ResizeHandleProps): ReactNode {
  return (
    <div
      className="rbs-stage-resize"
      aria-hidden="true"
      onPointerDown={(event) => {
        followPointer(event, isRightToLeft(event.currentTarget) ? widenCardLeftwards : widenCard);
      }}
    />
  );
}

type ShownCardProps = StageCardProps & {
  chosen: PlacedPiece;
  choose: (placed: PlacedPiece) => void;
  memory: StageCardMemory;
  remember: (next: StageCardMemory) => void;
  // Docked on a portrait tablet, or filling the Stage tab on a phone: it can't move (09 §4).
  isFixed: boolean;
  // On a phone the stage has its own tab, so there is nothing to hide it from.
  canHide: boolean;
};

function ShownCard(props: ShownCardProps): ReactNode {
  const { pieces, chosen, parts, memory, remember } = props;
  const idStart = useId();
  const [card, setCard] = useState<HTMLElement | null>(null);
  const ratio = chosen.piece.aspectRatio ?? DEFAULT_STAGE_RATIO;
  const moves = useCardMoves({
    card,
    place: memory.place,
    ratio,
    remember: (place) => {
      remember({ ...memory, place });
    },
  });
  const modes = useStageModes(card, memory, remember);
  const isMovable = memory.mode === 'card' && !props.isFixed;
  return (
    <section
      ref={setCard}
      id="rbs-stage"
      className="rbs-stage-card"
      data-rbs-target="stage"
      data-mode={memory.mode}
      // A failed block behind the card counts as out of view (08 §12). Full screen and a phone's Stage tab hide all blocks.
      data-covers-blocks={memory.mode !== 'full' && props.canHide ? '' : undefined}
      aria-label={parts.findText('window.spaces.stage')}
      data-space
      tabIndex={-1}
      style={cardStyle(ratio, isMovable ? moves.shownPlace : undefined)}
      onKeyDown={modes.leaveOnEscape}
    >
      <StageHeader {...props} idStart={idStart} isMovable={isMovable} moves={moves} modes={modes} />
      <StageBody
        chosen={chosen}
        tabId={pieces.length > 1 ? `${idStart}-${chosen.fullName}` : undefined}
        isHidden={memory.mode === 'hidden'}
        parts={parts}
      />
      {isMovable && <ResizeHandle followPointer={moves.followPointer} />}
    </section>
  );
}

/** The stage card: the stage pieces in a card over the workspace that moves, resizes, goes full screen or hides (09 §3.3, §4.1). */
export function StageCard(props: StageCardProps): ReactNode {
  const size = useLayoutSize();
  const isDocked = useMediaQuery(DOCKED_QUERY);
  const [memory, remember] = useStageMemory(props.userSettings, size);
  // The lowest order is the first tab and the default one (09 §3.2).
  const [chosenName, setChosenName] = useState(props.pieces[0]?.fullName);
  const chosen = props.pieces.find((placed) => placed.fullName === chosenName) ?? props.pieces[0];
  // With no stage piece the card is not shown (09 §3.2).
  if (chosen === undefined) return null;
  return (
    <ShownCard
      {...props}
      chosen={chosen}
      choose={(placed) => {
        setChosenName(placed.fullName);
      }}
      memory={memory}
      remember={remember}
      isFixed={isDocked || size === 'phone'}
      canHide={size !== 'phone'}
    />
  );
}
