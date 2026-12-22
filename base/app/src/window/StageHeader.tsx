import type { ReactNode } from 'react';
import { CardHeader } from './CardHeader';
import type { CardButton } from './CardHeader';
import type { PlacedPiece } from './piece-order';
import { SharedSpaceItems } from './PieceView';
import type { PieceParts } from './PieceView';
import type { StageCardMemory, StageMode } from './stage-card-place';
import type { StageMoves } from './use-stage-moves';
import { usePieceButtons } from './use-piece-buttons';

type StageHeaderProps = {
  parts: PieceParts;
  // The plugins' buttons in the `stage.buttons` space, like Clear and Grid.
  buttonPieces: PlacedPiece[];
  memory: StageCardMemory;
  isMovable: boolean;
  // On a phone the stage has its own tab, so there is no tray to minimize it to.
  canMinimize: boolean;
  moves: StageMoves;
  modes: { changeMode: (mode: StageMode) => void };
};

// The App owns these buttons; plugins add theirs before them in the `stage.buttons` space. Full screen shows one labelled
// button back, and the run buttons float over it, so Play shows only once.
function modeButtons({ memory, modes, canMinimize, parts }: StageHeaderProps): CardButton[] {
  const press = (mode: StageMode) => () => {
    modes.changeMode(mode);
  };
  const { findText } = parts;
  if (memory.mode === 'full') {
    const words = findText('window.tools.backToWindow');
    return [{ name: 'back', icon: 'restore', label: words, press: press('card'), hasWords: true }];
  }
  const maximize: CardButton = {
    name: 'maximize',
    icon: 'maximize',
    label: findText('window.tools.maximizeStage'),
    press: press('full'),
  };
  if (!canMinimize) return [maximize];
  const minimize: CardButton = {
    name: 'minimize',
    icon: 'minimize',
    label: findText('window.tools.minimizeStage'),
    press: press('minimized'),
  };
  return [minimize, maximize];
}

/** The stage window's header: its name, which moves the window, the plugins' buttons, and minimize and maximize. */
export function StageHeader(props: StageHeaderProps): ReactNode {
  const { parts, buttonPieces } = props;
  const buttons = usePieceButtons(buttonPieces, parts.kernel);
  return (
    <CardHeader
      icon="stage"
      title={parts.findText('window.spaces.stage')}
      handle={
        props.isMovable
          ? { moves: props.moves, help: parts.findText('window.stageMoveHelp') }
          : undefined
      }
      buttons={modeButtons(props)}
      pieces={
        <SharedSpaceItems builtIns={[]} pieces={buttonPieces} parts={parts} buttons={buttons} />
      }
    />
  );
}
