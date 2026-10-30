import { useCallback, useId, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { CardCorner } from './CardCorner';
import type { CardPlace } from './card-place';
import type { PlacedPiece } from './piece-order';
import { PieceView } from './PieceView';
import type { PieceParts } from './PieceView';
import { StageHeader } from './StageHeader';
import { keepInside, WORKSPACE_BUTTONS_ROOM } from './stage-card-place';
import type { StageCardMemory } from './stage-card-place';
import { measureArea, useCardMoves } from './use-card-moves';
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

// The card's height follows its width, because the stage keeps its aspect ratio (09 §4.1).
function useStageFit(ratio: number) {
  return useCallback(
    (card: HTMLElement, place: CardPlace) => {
      const headerHeight = card.offsetHeight - card.offsetWidth / ratio;
      return keepInside(place, measureArea(card), { headerHeight, ratio });
    },
    [ratio],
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
    fit: useStageFit(ratio),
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
      className="rbs-card rbs-stage-card"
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
      {isMovable && <CardCorner moves={moves} />}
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
