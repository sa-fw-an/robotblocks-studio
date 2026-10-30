import type { ReactNode } from 'react';
import type { IconName } from '@rbs/plugin-api';
import { CardHeader } from './CardHeader';
import type { CardButton } from './CardHeader';
import type { PlacedPiece } from './piece-order';
import { TabList } from './PieceTabs';
import type { PieceParts } from './PieceView';
import type { StageCardMemory, StageMode } from './stage-card-place';
import type { CardMoves } from './use-card-moves';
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

type StageHeaderProps = {
  pieces: PlacedPiece[];
  chosen: PlacedPiece;
  choose: (placed: PlacedPiece) => void;
  parts: PieceParts;
  memory: StageCardMemory;
  idStart: string;
  isMovable: boolean;
  canHide: boolean;
  moves: CardMoves;
  modes: { changeMode: (mode: StageMode) => void };
};

function modeButtons({ memory, modes, canHide, parts }: StageHeaderProps): CardButton[] {
  const buttons = MODE_BUTTONS[memory.mode].filter((button) => canHide || button.name !== 'hide');
  return buttons.map((button) => ({
    name: button.name,
    icon: button.icon,
    label: parts.findText(button.label),
    press: () => {
      modes.changeMode(button.next);
    },
  }));
}

/** The stage card's header: its name, which moves the card, the stage tabs, and the mode buttons. A hidden card
    folds into just this bar (09 §3.3, §4.1). */
export function StageHeader(props: StageHeaderProps): ReactNode {
  const { pieces, chosen, parts, memory, idStart } = props;
  const label = parts.findText('window.spaces.stage');
  return (
    <CardHeader
      icon="stage"
      title={label}
      handle={
        props.isMovable
          ? { moves: props.moves, help: parts.findText('window.stageMoveHelp') }
          : undefined
      }
      buttons={modeButtons(props)}
    >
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
    </CardHeader>
  );
}
