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

type AddButtonProps = {
  registry: Pick<Registry, 'pieces'>;
  parts: PieceParts;
  // On a phone it is a wide button at the foot of the Tools tab, else the last button of the rail.
  isPhone: boolean;
  // The side panel shows More blocks or More tools now, so the rail marks the button.
  isCurrent: boolean;
  showMoreBlocks: () => void;
  showMoreTools: () => void;
};

// Beside the rail the menu opens over the workspace, its foot level with the button's. On a phone it opens above the button.
function menuPoint(button: HTMLElement, isPhone: boolean): Position {
  const box = button.getBoundingClientRect();
  const isMirrored = isRightToLeft(button);
  if (isPhone) return { x: isMirrored ? box.right : box.left, y: box.top };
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
  const { parts } = props;
  const words = parts.findText('window.rail.add');
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const [menuAt, setMenuAt] = useState<Position>();
  const pieces = listPieces(props.registry, 'add.menu');
  return (
    <>
      <button
        ref={setButton}
        type="button"
        className={props.isPhone ? 'rbs-phone-add' : 'rbs-rail-item'}
        aria-current={props.isCurrent ? 'true' : undefined}
        aria-haspopup="menu"
        aria-expanded={menuAt !== undefined}
        onClick={(event) => {
          setMenuAt(
            menuAt === undefined ? menuPoint(event.currentTarget, props.isPhone) : undefined,
          );
        }}
      >
        <Icon name="plus" />
        <span className="rbs-rail-words">{words}</span>
      </button>
      {menuAt !== undefined && (
        <Menu
          label={words}
          at={menuAt}
          items={[...listItems(props), ...listPieceItems(pieces, parts)]}
          opener={button}
          close={() => {
            setMenuAt(undefined);
          }}
        />
      )}
      {pieces.map((placed) => (
        <PieceView key={placed.fullName} placed={placed} parts={parts} isInMenu />
      ))}
    </>
  );
}
