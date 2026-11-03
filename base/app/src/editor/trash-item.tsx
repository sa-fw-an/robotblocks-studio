import { useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import { DialogBox, Icon } from '@rbs/plugin-api';
import { fillWords } from '../window/language-files';
import type { BlockEditor } from './block-editor';
import type { StackLayout } from './layout-types';
import { myBlockToMoving } from './my-blocks';
import { PaletteFrame } from './palette-blocks';
import { restoreFromTrash, takeOutOfTrash } from './trash';
import type { TrashItem } from './trash';

// The picture is drawn smaller than a block, so words stay readable; a tall stack shows its top part (08 §9).
const PICTURE_SCALE = 0.7;
const PICTURE_MAX_HEIGHT = 112;
const MINUTE_MS = 60_000;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1440;

// A cut picture may still show part of every block, when the last one is tall, like a loop.
type TrashPicture = { layout: StackLayout; isCut: boolean; hiddenCount: number };

// Read from the item's fragment text like a My Block, and laid out once.
function useTrashPicture(editor: BlockEditor, text: string): TrashPicture | undefined {
  return useMemo(() => {
    const moving = myBlockToMoving(editor, text);
    if (moving === undefined) return undefined;
    const layout = editor.layoutMoving(editor.source.read(), moving);
    const shownHeight = PICTURE_MAX_HEIGHT / PICTURE_SCALE;
    if (layout.height <= shownHeight) return { layout, isCut: false, hiddenCount: 0 };
    const shown = layout.boxes.filter((box) => box.y < shownHeight);
    const cut = { ...layout, boxes: shown, height: shownHeight };
    return { layout: cut, isCut: true, hiddenCount: layout.boxes.length - shown.length };
  }, [editor, text]);
}

function PictureOfBlocks(props: { editor: BlockEditor; picture: TrashPicture }) {
  const { editor, picture } = props;
  return (
    <div
      className={picture.isCut ? 'rbs-trash-picture is-cut' : 'rbs-trash-picture'}
      aria-hidden="true"
    >
      <PaletteFrame layout={picture.layout} scale={PICTURE_SCALE} />
      {picture.hiddenCount > 0 ? (
        <span className="rbs-trash-more">
          {fillWords(editor.findText('editor.moreBlocks'), { count: picture.hiddenCount })}
        </span>
      ) : null}
    </div>
  );
}

// "2 minutes ago", "3 hours ago" or "2 days ago", in the window's language.
function sayMinutesAgo(minutes: number): string {
  const format = new Intl.RelativeTimeFormat(document.documentElement.lang || undefined);
  if (minutes < MINUTES_PER_HOUR) return format.format(-minutes, 'minute');
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  if (minutes < MINUTES_PER_DAY) return format.format(-hours, 'hour');
  return format.format(-Math.floor(minutes / MINUTES_PER_DAY), 'day');
}

// "deleted 2 minutes ago", in the window's language.
function deletedWords(editor: BlockEditor, deletedAt: number): string {
  const minutes = Math.floor((Date.now() - deletedAt) / MINUTE_MS);
  if (minutes < 1) return editor.findText('editor.deletedJustNow');
  return fillWords(editor.findText('editor.deletedWhen'), { when: sayMinutesAgo(minutes) });
}

function countWords(editor: BlockEditor, count: number): string {
  if (count === 1) return editor.findText('editor.blocksInTrashOne');
  return fillWords(editor.findText('editor.blocksInTrash'), { count });
}

type ForeverAskProps = { editor: BlockEditor; about: string; remove: () => void; keep: () => void };

// Delete forever asks first; Keep takes the focus, so Enter can't delete by accident.
function ForeverAsk({ editor, about, remove, keep }: ForeverAskProps) {
  return (
    <DialogBox
      role="alertdialog"
      title={editor.findText('editor.deleteForeverAsk')}
      isDestructive
      confirm={{ words: editor.findText('editor.deleteForever'), press: remove }}
      cancel={{ words: editor.findText('editor.deleteForeverNo'), press: keep }}
    >
      <p>{about}</p>
    </DialogBox>
  );
}

type ItemActions = { restore: () => void; ask: () => void };

function ItemButtons(props: ItemActions & { editor: BlockEditor }) {
  const { editor } = props;
  return (
    <div className="rbs-trash-actions">
      <button type="button" onClick={props.restore}>
        <Icon name="undo" />
        {editor.findText('editor.restore')}
      </button>
      <button type="button" onClick={props.ask}>
        <Icon name="trash" />
        {editor.findText('editor.deleteForever')}
      </button>
    </div>
  );
}

function focusItem(element: Element | null | undefined): boolean {
  if (!(element instanceof HTMLElement)) return false;
  element.focus();
  return true;
}

// Arrows move between items; Enter restores; Delete asks to delete forever (08 §9, §13.3).
function pressItemKey(event: KeyboardEvent<HTMLElement>, actions: ItemActions): void {
  if (event.target !== event.currentTarget) return;
  const row = event.currentTarget;
  if (event.key === 'ArrowDown') focusItem(row.nextElementSibling);
  else if (event.key === 'ArrowUp') focusItem(row.previousElementSibling);
  else if (event.key === 'Enter') actions.restore();
  else if (event.key === 'Delete' || event.key === 'Backspace') actions.ask();
  else return;
  event.preventDefault();
}

// Restore and Delete forever; as the item leaves, the focus goes to the next item, or back to the trash button.
function useItemActions(
  editor: BlockEditor,
  item: TrashItem,
  row: RefObject<HTMLLIElement | null>,
) {
  const [isAsking, setIsAsking] = useState(false);
  const leave = (): void => {
    const next = row.current?.nextElementSibling ?? row.current?.previousElementSibling;
    if (!focusItem(next)) editor.elements.trashButton?.focus();
  };
  return {
    isAsking,
    restore: () => {
      leave();
      void restoreFromTrash(editor.trash, item, editor);
    },
    ask: () => {
      setIsAsking(true);
    },
    remove: () => {
      leave();
      takeOutOfTrash(editor.trash, item);
    },
    keep: () => {
      setIsAsking(false);
    },
  };
}

type TrashEntryProps = { editor: BlockEditor; item: TrashItem; isTabStop: boolean };

/** One delete in the open trash: a picture of its blocks, what and when, Restore and Delete forever (08 §9). */
export function TrashEntry({ editor, item, isTabStop }: TrashEntryProps) {
  const row = useRef<HTMLLIElement>(null);
  const actions = useItemActions(editor, item, row);
  const picture = useTrashPicture(editor, item.text);
  const name = editor.findLook(item.blockName)?.text.label ?? item.blockName;
  const count = countWords(editor, item.count);
  const deleted = deletedWords(editor, item.deletedAt);
  return (
    <li
      ref={row}
      className="rbs-trash-item"
      tabIndex={isTabStop ? 0 : -1}
      aria-label={`${name}, ${count}, ${deleted}`}
      onKeyDown={(event) => {
        pressItemKey(event, actions);
      }}
    >
      {picture === undefined ? null : <PictureOfBlocks editor={editor} picture={picture} />}
      <span className="rbs-trash-name">{name}</span>
      <span className="rbs-trash-about">
        <span>{count}</span>
        <span>{deleted}</span>
      </span>
      <ItemButtons editor={editor} restore={actions.restore} ask={actions.ask} />
      {actions.isAsking && (
        <ForeverAsk
          editor={editor}
          about={`${name}, ${count}`}
          remove={actions.remove}
          keep={actions.keep}
        />
      )}
    </li>
  );
}
