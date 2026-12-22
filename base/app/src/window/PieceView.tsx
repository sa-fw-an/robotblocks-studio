import type { Kernel } from '@rbs/kernel';
import type { ReactNode } from 'react';
import { Icon, IconButton, pluginIcon } from '@rbs/plugin-api';
import type { IconName, PieceButtonState, PluginApi } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { fillWords } from './language-files';
import { PieceBoundary } from './PieceBoundary';
import type { PlacedPiece } from './piece-order';
import { buttonStateOf } from './use-piece-buttons';
import type { PieceButtons } from './use-piece-buttons';

/** What every window part that shows plugin pieces needs. */
export type PieceParts = { kernel: Pick<Kernel, 'apiFor'>; findText: FindText };

type PieceViewProps = {
  placed: PlacedPiece;
  parts: PieceParts;
  // Its button is an item in a menu, like More or Help, so only its view shows here.
  isInMenu?: boolean;
  buttonState?: PieceButtonState;
};

type PieceButtonProps = {
  icon: IconName;
  label: string;
  state: PieceButtonState;
  press: () => void;
  findText: FindText;
};

// A greyed button stays in the tab order, so a keyboard or screen reader can still hear why it is off.
function PieceButton({ icon, label, state, press, findText }: PieceButtonProps): ReactNode {
  if (state.kind === 'hidden') return null;
  if (state.kind === 'ready') {
    return <IconButton icon={icon} label={label} onClick={press} hasWords />;
  }
  return (
    <button
      type="button"
      className="rbs-icon-button"
      aria-label={label}
      aria-description={state.why}
      aria-disabled="true"
      data-tip={fillWords(findText('window.pieceOff'), { label, why: state.why })}
    >
      <Icon name={icon} />
      <span className="rbs-button-words">{label}</span>
    </button>
  );
}

function pressOf(act: (api: PluginApi) => void, api: PluginApi): () => void {
  return () => {
    act(api);
  };
}

/** One plugin piece. Its view gets its own plugin's `api` and nothing else. A piece with `act` gets
    its button from the base, unless a menu has it as an item; its view stays either way. */
export function PieceView(props: PieceViewProps): ReactNode {
  const { placed, parts, isInMenu = false, buttonState = { kind: 'ready' } } = props;
  const { act, icon, label, view: View } = placed.piece;
  const api = parts.kernel.apiFor(placed.plugin);
  return (
    <PieceBoundary failedLabel={parts.findText('window.pieceFailed')}>
      {act !== undefined && !isInMenu && (
        <PieceButton
          icon={pluginIcon(icon)}
          label={parts.findText(label)}
          state={buttonState}
          press={pressOf(act, api)}
          findText={parts.findText}
        />
      )}
      {View !== undefined && <View api={api} />}
    </PieceBoundary>
  );
}

/** One of the base's own items in a space that plugins share, with its order number. */
export type BuiltInItem = { order: number; name: string; view: ReactNode };

type SharedSpaceProps = {
  builtIns: BuiltInItem[];
  pieces: PlacedPiece[];
  parts: PieceParts;
  // The toolbar's pieces that moved into More, by full name.
  moved?: readonly string[];
  // The button states of the space's pieces, by full name.
  buttons?: PieceButtons;
};

/** The base's items and the plugins' pieces in one space, by order number. The base goes first on a tie. */
export function SharedSpaceItems({
  builtIns,
  pieces,
  parts,
  moved = [],
  buttons = new Map(),
}: SharedSpaceProps): ReactNode {
  const items = [
    ...builtIns.map((item) => ({ order: item.order, key: `base.${item.name}`, view: item.view })),
    ...pieces.map((placed) => ({
      order: placed.piece.order,
      key: placed.fullName,
      view: (
        <PieceView
          placed={placed}
          parts={parts}
          isInMenu={moved.includes(placed.fullName)}
          buttonState={buttonStateOf(buttons, placed.fullName)}
        />
      ),
    })),
  ];
  // Sorting keeps the order of equal items, so the base's items stay ahead of a piece with their number.
  items.sort((first, second) => first.order - second.order);
  return items.map((item) => (
    <div
      key={item.key}
      className="rbs-space-item"
      data-rbs-target={item.key}
      data-moved={moved.includes(item.key) ? '' : undefined}
    >
      {item.view}
    </div>
  ));
}
