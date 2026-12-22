import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Registry } from '@rbs/kernel';
import { Icon } from '@rbs/plugin-api';
import type { Position } from '@rbs/plugin-api';
import { Menu } from '../../menu';
import type { MenuItem } from '../../menu';
import { isRightToLeft } from '../../reading-direction';
import { listPieceItems } from '../piece-menu-items';
import { listPieces } from '../piece-order';
import { PieceView } from '../PieceView';
import type { PieceParts } from '../PieceView';

type AddPlace = 'rail' | 'panel' | 'phone';

type AddButtonProps = {
  registry: Pick<Registry, 'pieces'>;
  parts: PieceParts;
  // The last button of the rail, or a wide button at the foot of the side panel or of a phone's Tools tab.
  place: AddPlace;
  // The side panel shows More blocks or More tools now, so the button is marked.
  isCurrent: boolean;
  showMoreBlocks: () => void;
  showMoreTools: () => void;
};

const CLASS_NAMES: Record<AddPlace, string> = {
  rail: 'rbs-rail-item',
  panel: 'rbs-panel-add',
  phone: 'rbs-phone-add',
};

// Beside the rail the menu opens over the workspace, its foot level with the button's. Else it opens above the button.
function menuPoint(button: HTMLElement, place: AddPlace): Position {
  const box = button.getBoundingClientRect();
  const isMirrored = isRightToLeft(button);
  if (place !== 'rail') return { x: isMirrored ? box.right : box.left, y: box.top };
  return { x: isMirrored ? box.left : box.right, y: box.bottom };
}

function listItems(props: AddButtonProps): MenuItem[] {
  const { findText } = props.parts;
  return [
    { words: findText('window.rail.moreBlocks'), icon: 'blocks', act: props.showMoreBlocks },
    { words: findText('window.rail.moreTools'), icon: 'toolGrid', act: props.showMoreTools },
  ];
}

/** The Add button and its menu: More blocks, More tools, then the plugins' `add.menu` pieces, like adding a picture. */
export function AddButton(props: AddButtonProps): ReactNode {
  const { parts, place } = props;
  const words = parts.findText('window.rail.add');
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const [menuAt, setMenuAt] = useState<Position>();
  const pieces = listPieces(props.registry, 'add.menu');
  const items = [...listItems(props), ...listPieceItems(pieces, parts)];
  const close = () => {
    setMenuAt(undefined);
  };
  return (
    <>
      <button
        ref={setButton}
        type="button"
        className={CLASS_NAMES[place]}
        aria-current={props.isCurrent ? 'true' : undefined}
        aria-haspopup="menu"
        aria-expanded={menuAt !== undefined}
        onClick={(event) => {
          if (menuAt === undefined) setMenuAt(menuPoint(event.currentTarget, place));
          else close();
        }}
      >
        <Icon name="plus" />
        <span className="rbs-rail-words">{words}</span>
      </button>
      {menuAt !== undefined && (
        <Menu label={words} at={menuAt} items={items} opener={button} close={close} />
      )}
      {pieces.map((placed) => (
        <PieceView key={placed.fullName} placed={placed} parts={parts} isInMenu />
      ))}
    </>
  );
}
