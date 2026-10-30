import './overlays.css';
import './trash.css';
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { BlockId } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import type { BlockEditor } from './block-editor';
import { useCloseOnPressOutside } from '../press-outside';
import { EmptyState } from '../window/EmptyState';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { fillWords } from '../window/language-files';
import { goHome, zoomStep } from './pan-zoom';
import { emptyTrash, restoreFromTrash } from './trash';
import type { TrashItem } from './trash';

function TrashRow(props: { editor: BlockEditor; item: TrashItem }) {
  const { editor, item } = props;
  const label = editor.findLook(item.blockName)?.text.label ?? item.blockName;
  const { count } = item;
  const countWords =
    count === 1
      ? editor.findText('editor.blocksInTrashOne')
      : fillWords(editor.findText('editor.blocksInTrash'), { count });
  return (
    <li>
      <span className="rbs-trash-name">{label}</span>
      <span className="rbs-trash-count">{countWords}</span>
      <button
        type="button"
        onClick={() => {
          void restoreFromTrash(editor.trash, item, editor);
        }}
      >
        <Icon name="undo" />
        {editor.findText('editor.restore')}
      </button>
    </li>
  );
}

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
      onClick={() => {
        setIsAsking(true);
      }}
    >
      <Icon name="trash" />
      {editor.findText('editor.emptyTrash')}
    </button>
  );
}

// Escape closes a panel only; it must not also stop the program (09 §7.1).
function closeOnEscape(event: KeyboardEvent, close: () => void): void {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  close();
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
      ) : null}
      <ul>
        {items.map((item) => (
          <TrashRow key={item.top} editor={editor} item={item} />
        ))}
      </ul>
      {items.length > 0 ? <EmptyTrashButton editor={editor} /> : null}
    </section>
  );
}

/** The open trash: each delete with a Restore button, newest first. A press outside or Escape closes it (08 §9). */
export function TrashPanel(props: { editor: BlockEditor }) {
  const isOpen = useStore(props.editor.workspace, (state) => state.isTrashOpen);
  return isOpen ? <OpenTrash editor={props.editor} /> : null;
}

function SquareButton(props: { kind: IconName; words: string; onPress: () => void }) {
  return (
    <button
      type="button"
      className="rbs-square-button"
      aria-label={props.words}
      onClick={props.onPress}
    >
      <Icon name={props.kind} />
    </button>
  );
}

function TrashButton(props: { editor: BlockEditor }) {
  const { editor } = props;
  const isTrashOpen = useStore(editor.workspace, (state) => state.isTrashOpen);
  // While blocks are dragged over it, the trash opens (08 §6.3).
  const isOverTrash = useStore(editor.workspace, (state) => state.drag?.isOverTrash === true);
  return (
    <button
      ref={(element) => {
        editor.elements.trashButton = element;
      }}
      type="button"
      className={isOverTrash ? 'rbs-square-button is-open' : 'rbs-square-button'}
      aria-label={editor.findText('editor.trash')}
      aria-expanded={isTrashOpen}
      onClick={() => {
        editor.workspace.setState({ isTrashOpen: !isTrashOpen });
      }}
    >
      <Icon name="trash" />
    </button>
  );
}

// Select mode: a tap selects and a drag on empty space draws a box. It is how touch users select (08 §8).
function SelectButton(props: { editor: BlockEditor }) {
  const { editor } = props;
  const isSelecting = useStore(editor.workspace, (state) => state.isSelecting);
  return (
    <button
      type="button"
      className="rbs-square-button"
      aria-label={editor.findText('editor.select')}
      aria-pressed={isSelecting}
      onClick={() => {
        editor.workspace.setState({ isSelecting: !isSelecting });
      }}
    >
      <Icon name="select" />
    </button>
  );
}

/** The square buttons in the workspace corner: select, trash, Home, zoom out and zoom in (08 §8, 09 §3.3). */
export function WorkspaceButtons(props: { editor: BlockEditor }) {
  const { editor } = props;
  const { findText } = editor;
  return (
    <div className="rbs-workspace-buttons" data-covers-blocks>
      <SelectButton editor={editor} />
      <TrashButton editor={editor} />
      <SquareButton
        kind="home"
        words={findText('editor.home')}
        onPress={() => {
          goHome(editor);
        }}
      />
      <SquareButton
        kind="minus"
        words={findText('editor.zoomOut')}
        onPress={() => {
          zoomStep(editor, false);
        }}
      />
      <SquareButton
        kind="plus"
        words={findText('editor.zoomIn')}
        onPress={() => {
          zoomStep(editor, true);
        }}
      />
    </div>
  );
}

type BubbleProps = {
  editor: BlockEditor;
  block: BlockId;
  label: string;
  words: string;
  opener?: HTMLElement | null;
};

// The bubble takes focus when it opens. Escape or Close shuts it and gives focus back to its block (09 §13.1).
// A press outside shuts it and leaves focus where the press put it (08 §10).
function Bubble({ editor, block, label, words, opener }: BubbleProps) {
  const bubble = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeButton.current?.focus();
  }, []);
  function hide(): void {
    editor.workspace.setState({ helpBlock: undefined, warningBlock: undefined });
  }
  function close(): void {
    hide();
    editor.elements.workspace?.querySelector<HTMLElement>(`[data-block="${block}"]`)?.focus();
  }
  useCloseOnPressOutside(bubble, hide, opener);
  return (
    <div
      ref={bubble}
      role="dialog"
      className="rbs-bubble"
      aria-label={label}
      onKeyDown={(event) => {
        closeOnEscape(event, close);
      }}
    >
      <p>{words}</p>
      <button ref={closeButton} type="button" onClick={close}>
        {editor.findText('editor.close')}
      </button>
    </div>
  );
}

// A placeholder's help says which plugin it needs (08 §10).
function helpWords(editor: BlockEditor, blockName: string): string {
  const help = editor.findLook(blockName)?.text.help;
  if (help !== undefined) return help;
  const plugin = blockName.slice(0, blockName.indexOf('.'));
  return fillWords(editor.findText('editor.needsPlugin'), { plugin });
}

/** The "belongs inside" message for a block, naming the block it works best in (08 §12). */
export function belongsInsideWords(editor: BlockEditor, blockName: string): string {
  const hint = editor.findLook(blockName)?.definition.belongsInside?.[0] ?? '';
  const block = editor.findLook(hint)?.text.label ?? hint;
  return fillWords(editor.findText('editor.belongsInside'), { block });
}

/** A block's help from its plugin's text, or the "belongs inside" message when its badge was tapped (08 §10, §12). */
export function BlockBubble(props: { editor: BlockEditor }) {
  const { editor } = props;
  const helpBlock = useStore(editor.workspace, (state) => state.helpBlock);
  const warningBlock = useStore(editor.workspace, (state) => state.warningBlock);
  const blocks = editor.source.read().blocks;
  const helpName = helpBlock === undefined ? undefined : blocks[helpBlock]?.name;
  if (helpBlock !== undefined && helpName !== undefined) {
    return (
      <Bubble
        editor={editor}
        block={helpBlock}
        label={editor.findText('editor.help')}
        words={helpWords(editor, helpName)}
      />
    );
  }
  const warningName = warningBlock === undefined ? undefined : blocks[warningBlock]?.name;
  if (warningBlock === undefined || warningName === undefined) return null;
  const words = belongsInsideWords(editor, warningName);
  const label = editor.findText('editor.warning');
  // A tap on the badge that opened the message closes it, so a press there is not a press outside.
  const badge = editor.elements.workspace?.querySelector<HTMLElement>(
    `[data-block="${warningBlock}"] > .rbs-warning-badge`,
  );
  return <Bubble editor={editor} block={warningBlock} label={label} words={words} opener={badge} />;
}
