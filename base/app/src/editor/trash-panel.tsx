import './trash.css';
import { useRef, useState } from 'react';
import { useStore } from 'zustand';
import { DialogBox, Icon } from '@rbs/plugin-api';
import type { BlockEditor } from './block-editor';
import { useCloseOnPressOutside } from '../press-outside';
import { EmptyState } from '../window/EmptyState';
import { emptyTrash, restoreAll } from './trash';
import type { TrashItem } from './trash';
import { TrashEntry } from './trash-item';
import { closeOnEscape } from './workspace-panels';

function EmptyTrashAsk(props: { editor: BlockEditor; done: () => void }) {
  const { editor, done } = props;
  return (
    <DialogBox
      role="alertdialog"
      title={editor.findText('editor.emptyTrash')}
      isDestructive
      confirm={{
        words: editor.findText('editor.emptyTrashYes'),
        press: () => {
          emptyTrash(editor.trash);
          done();
        },
      }}
      cancel={{ words: editor.findText('editor.emptyTrashNo'), press: done }}
    >
      <p>{editor.findText('editor.emptyTrashAsk')}</p>
    </DialogBox>
  );
}

// Empty trash asks first.
function EmptyTrashButton(props: { editor: BlockEditor }) {
  const { editor } = props;
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <button
        type="button"
        className="rbs-trash-empty"
        onClick={() => {
          setIsAsking(true);
        }}
      >
        <Icon name="trash" />
        {editor.findText('editor.emptyTrash')}
      </button>
      {isAsking && (
        <EmptyTrashAsk
          editor={editor}
          done={() => {
            setIsAsking(false);
          }}
        />
      )}
    </>
  );
}

// Restore all puts every item back as one edit step, so it needs no question: one undo takes it back.
function RestoreAllButton(props: { editor: BlockEditor }) {
  const { editor } = props;
  return (
    <button
      type="button"
      className="rbs-trash-restore-all"
      onClick={() => {
        void restoreAll(editor.trash, editor);
      }}
    >
      <Icon name="undo" />
      {editor.findText('editor.restoreAll')}
    </button>
  );
}

// Two items can hold blocks with the same ids, deleted at different times.
const itemKey = ({ top, deletedAt }: TrashItem) => `${top} ${deletedAt}`;

function OpenTrash(props: { editor: BlockEditor }) {
  const { editor } = props;
  const panel = useRef<HTMLElement>(null);
  const items = useStore(editor.trash, (state) => state.items);
  const close = (): void => {
    editor.workspace.setState({ isTrashOpen: false });
  };
  useCloseOnPressOutside(panel, close, editor.elements.trashButton);
  return (
    <section
      ref={panel}
      className="rbs-trash-panel"
      aria-label={editor.findText('editor.trash')}
      onKeyDown={(event) => {
        closeOnEscape(event, close);
      }}
    >
      {items.length === 0 ? (
        <EmptyState icon="trash" words={editor.findText('editor.trashEmpty')} />
      ) : (
        <ul className="rbs-trash-list">
          {items.map((item, index) => (
            <TrashEntry key={itemKey(item)} editor={editor} item={item} isTabStop={index === 0} />
          ))}
        </ul>
      )}
      {/* With one item, its own Restore and Delete forever already do this. */}
      {items.length > 1 ? (
        <div className="rbs-trash-footer">
          <RestoreAllButton editor={editor} />
          <EmptyTrashButton editor={editor} />
        </div>
      ) : null}
    </section>
  );
}

/** The open trash: a picture of each delete, newest first. A press outside or Escape closes it. */
export function TrashPanel(props: { editor: BlockEditor }) {
  const isOpen = useStore(props.editor.workspace, (state) => state.isTrashOpen);
  return isOpen ? <OpenTrash editor={props.editor} /> : null;
}
