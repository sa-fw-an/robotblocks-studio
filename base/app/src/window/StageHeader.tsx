import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import type { PlacedPiece } from './piece-order';
import { TabList } from './PieceTabs';
import type { PieceParts } from './PieceView';
import type { StageCardMemory, StageMode } from './stage-card-place';
import type { PlaceChange } from './use-card-moves';
import type { StageButton } from './use-stage-modes';

// One mode button: its name, icon, words, and the mode it changes to.
type ModeButtonInfo = { name: StageButton; icon: IconName; label: string; next: StageMode };

// The buttons each mode shows. The App owns these; a stage piece draws its own, like grid and clear (09 §3.3).
const MODE_BUTTONS: Record<StageMode, ModeButtonInfo[]> = {
  card: [
    { name: 'full', icon: 'fullScreen', label: 'window.stageFullScreen', next: 'full' },
    { name: 'hide', icon: 'hide', label: 'window.stageHide', next: 'hidden' },
  ],
  full: [
    { name: 'leave', icon: 'leaveFullScreen', label: 'window.stageLeaveFullScreen', next: 'card' },
  ],
  hidden: [{ name: 'show', icon: 'rollDown', label: 'window.stageShow', next: 'card' }],
};

type ModeButtonsProps = Pick<StageHeaderProps, 'memory' | 'modes' | 'canHide' | 'parts'>;

// Like the window's other icon buttons, each with a name so focus can come back to it after a mode change.
function ModeButtons({ memory, modes, canHide, parts }: ModeButtonsProps): ReactNode {
  const buttons = MODE_BUTTONS[memory.mode].filter((button) => canHide || button.name !== 'hide');
  return (
    <div className="rbs-stage-buttons">
      {buttons.map((button) => (
        <button
          key={button.name}
          type="button"
          className="rbs-icon-button"
          aria-label={parts.findText(button.label)}
          data-tip={parts.findText(button.label)}
          data-stage-button={button.name}
          onClick={() => {
            modes.changeMode(button.next);
          }}
        >
          <Icon name={button.icon} />
        </button>
      ))}
    </div>
  );
}

type StageHeaderProps = {
  pieces: PlacedPiece[];
  chosen: PlacedPiece;
  choose: (placed: PlacedPiece) => void;
  parts: PieceParts;
  memory: StageCardMemory;
  idStart: string;
  isMovable: boolean;
  canHide: boolean;
  moves: {
    moveByKey: (event: KeyboardEvent) => void;
    followPointer: (event: PointerEvent<HTMLElement>, change: PlaceChange) => void;
  };
  modes: { changeMode: (mode: StageMode) => void };
};

type StageTitleProps = Pick<StageHeaderProps, 'parts' | 'idStart' | 'isMovable' | 'moves'> & {
  label: string;
};

// The title is the card's handle: with keyboard focus on it, arrow keys move the card (09 §4.1).
function StageTitle({ label, parts, idStart, isMovable, moves }: StageTitleProps): ReactNode {
  if (!isMovable) {
    return <h2 className="rbs-stage-title">{label}</h2>;
  }
  return (
    <>
      <h2
        className="rbs-stage-title"
        tabIndex={0}
        aria-describedby={`${idStart}-help`}
        onKeyDown={moves.moveByKey}
      >
        {label}
      </h2>
      <span id={`${idStart}-help`} className="rbs-hidden">
        {parts.findText('window.stageMoveHelp')}
      </span>
    </>
  );
}

const moveCard: PlaceChange = (start, moveX, moveY) => ({
  ...start,
  x: start.x + moveX,
  y: start.y + moveY,
});

/** The stage card's header: its name, which moves the card, the stage tabs, and the mode buttons. A hidden card
    folds into just this bar (09 §3.3, §4.1). */
export function StageHeader(props: StageHeaderProps): ReactNode {
  const { pieces, chosen, parts, memory, idStart, isMovable, moves } = props;
  const label = parts.findText('window.spaces.stage');

  // A drag that starts on a button or tab is a press, not a move.
  function dragHeader(event: PointerEvent<HTMLElement>): void {
    if (!isMovable || !(event.target instanceof Element)) return;
    if (event.target.closest('button') !== null) return;
    moves.followPointer(event, moveCard);
  }

  return (
    <div className="rbs-stage-header" onPointerDown={dragHeader}>
      <Icon name="stage" />
      <StageTitle {...props} label={label} />
      {pieces.length > 1 && memory.mode !== 'hidden' && (
        <TabList
          pieces={pieces}
          chosen={chosen}
          choose={props.choose}
          idStart={idStart}
          parts={parts}
          label={label}
        />
      )}
      <ModeButtons {...props} />
    </div>
  );
}
