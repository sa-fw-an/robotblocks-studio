import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { Icon } from './icons';
import type { IconName } from './icons';
import type { PlacedPiece } from './piece-order';
import { TabList } from './PieceTabs';
import type { PieceParts } from './PieceView';
import type { StageCardMemory, StageMode } from './stage-card-place';
import type { PlaceChange } from './use-card-moves';
import type { StageButton } from './use-stage-modes';

type ModeButtonProps = {
  name: StageButton;
  icon: IconName;
  label: string;
  onClick: () => void;
};

// Like the window's other icon buttons, with a name so focus can come back to it after a mode change.
function ModeButton({ name, icon, label, onClick }: ModeButtonProps): ReactNode {
  return (
    <button
      type="button"
      className="rbs-icon-button"
      aria-label={label}
      data-tip={label}
      data-stage-button={name}
      onClick={onClick}
    >
      <Icon name={icon} />
    </button>
  );
}

type ModeButtonsProps = Pick<StageHeaderProps, 'memory' | 'modes' | 'canHide' | 'parts'>;

// The App owns full screen and hide; a stage piece draws its own buttons, like grid and clear (09 §3.3).
function ModeButtons({ memory, modes, canHide, parts }: ModeButtonsProps): ReactNode {
  const { findText } = parts;
  const { changeMode } = modes;
  if (memory.mode === 'full') {
    return (
      <div className="rbs-stage-buttons">
        <ModeButton
          name="leave"
          icon="leaveFullScreen"
          label={findText('window.stageLeaveFullScreen')}
          onClick={() => {
            changeMode('card');
          }}
        />
      </div>
    );
  }
  return (
    <div className="rbs-stage-buttons">
      <ModeButton
        name="full"
        icon="fullScreen"
        label={findText('window.stageFullScreen')}
        onClick={() => {
          changeMode('full');
        }}
      />
      {canHide && (
        <ModeButton
          name="hide"
          icon="hide"
          label={findText('window.stageHide')}
          onClick={() => {
            changeMode('hidden');
          }}
        />
      )}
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

// The small Stage button a hidden card folds into. Pressing it brings the card back (09 §4.1).
function ShowButton({ label, show }: { label: string; show: () => void }): ReactNode {
  return (
    <button
      type="button"
      className="rbs-stage-show"
      data-stage-button="show"
      aria-expanded={false}
      onClick={show}
    >
      <Icon name="stage" />
      {label}
    </button>
  );
}

type StageTitleProps = Pick<StageHeaderProps, 'parts' | 'idStart' | 'isMovable' | 'moves'> & {
  label: string;
};

// The title is the card's handle: with keyboard focus on it, arrow keys move the card (09 §4.1).
function StageTitle({ label, parts, idStart, isMovable, moves }: StageTitleProps): ReactNode {
  if (!isMovable) {
    return (
      <h2 className="rbs-stage-title">
        <Icon name="stage" />
        {label}
      </h2>
    );
  }
  return (
    <>
      <h2
        className="rbs-stage-title"
        tabIndex={0}
        aria-describedby={`${idStart}-help`}
        onKeyDown={moves.moveByKey}
      >
        <Icon name="stage" />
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

/** The stage card's header: its name, which moves the card, the stage tabs, and the mode buttons. Hidden, just a Stage button (09 §3.3, §4.1). */
export function StageHeader(props: StageHeaderProps): ReactNode {
  const { pieces, chosen, parts, memory, idStart, isMovable, moves, modes } = props;
  const label = parts.findText('window.spaces.stage');
  if (memory.mode === 'hidden') {
    return (
      <ShowButton
        label={label}
        show={() => {
          modes.changeMode('card');
        }}
      />
    );
  }

  // A drag that starts on a button or tab is a press, not a move.
  function dragHeader(event: PointerEvent<HTMLElement>): void {
    if (!isMovable || !(event.target instanceof Element)) return;
    if (event.target.closest('button') !== null) return;
    moves.followPointer(event, moveCard);
  }

  return (
    <div className="rbs-stage-header" onPointerDown={dragHeader}>
      <StageTitle {...props} label={label} />
      {pieces.length > 1 && (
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
