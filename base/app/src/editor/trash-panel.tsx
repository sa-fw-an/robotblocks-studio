import './trash.css';
import { useRef, useState } from 'react';
import { useStore } from 'zustand';
import { Icon } from '@rbs/plugin-api';
import type { BlockEditor } from './block-editor';
import { useCloseOnPressOutside } from '../press-outside';
import { EmptyState } from '../window/EmptyState';
import { emptyTrash } from './trash';
import { TrashEntry } from './trash-item';
import { closeOnEscape } from './workspace-panels';

function EmptyTrashAsk(props: { editor: BlockEditor; done: () => void }) {
  const { editor, done } = props;
  return (
    <div className="rbs-trash-ask">
      <p>{editor.findText('editor.emptyTrashAsk')}</p>
      <div className="rbs-trash-actions">
        <button
          type="button"
          className="rbs-trash-danger"
          onClick={() => {
            emptyTrash(editor.trash);
            done();
          }}
        >
          {editor.findText('editor.emptyTrashYes')}
        </button>
        <button type="button" onClick={done}>
          {editor.findText('editor.emptyTrashNo')}
        </button>
      </div>
    </div>
  );
}

// Empty trash asks first (08 §9).
function EmptyTrashButton(props: { editor: BlockEditor }) {
  const { editor } = props;
  const [isAsking, setIsAsking] = useState(false);
  if (isAsking) {
    return (
      <EmptyTrashAsk
        editor={editor}
        done={() => {
          setIsAsking(false);
        }}
      />
    );
  }
  return (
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
  );
}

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
            <TrashEntry key={item.top} editor={editor} item={item} isTabStop={index === 0} />
          ))}
        </ul>
      )}
      {items.length > 0 ? <EmptyTrashButton editor={editor} /> : null}
    </section>
  );
}

/** The open trash: a picture of each delete, newest first. A press outside or Escape closes it (08 §9). */
export function TrashPanel(props: { editor: BlockEditor }) {
  const isOpen = useStore(props.editor.workspace, (state) => state.isTrashOpen);
  return isOpen ? <OpenTrash editor={props.editor} /> : null;
}
