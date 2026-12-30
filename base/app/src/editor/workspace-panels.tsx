import './overlays.css';
import { useEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { BlockId } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import type { BlockEditor } from './block-editor';
import { BlockExample } from './block-example';
import { useCloseOnPressOutside } from '../press-outside';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { fillWords } from '../window/language-files';
import { hideOrShowBlocks } from './hide-blocks';
import { findPluginFailure, pluginFailureWords, TurnOnButton } from './missing-plugin';
import { showAllBlocks, zoomStep } from './pan-zoom';
import { MAX_ZOOM, MIN_ZOOM } from './workspace-view';

/** Closes a panel on Escape. Escape closes the panel only; it must not also stop the program. */
export function closeOnEscape(event: KeyboardEvent, close: () => void): void {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  close();
}

type SquareButtonProps = {
  kind: IconName;
  words: string;
  onPress: () => void;
  isOff?: boolean;
};

// A button that is off keeps the keyboard focus, so it is not `disabled`.
function SquareButton(props: SquareButtonProps) {
  return (
    <button
      type="button"
      className="rbs-square-button"
      aria-label={props.words}
      data-tip={props.words}
      aria-disabled={props.isOff}
      onClick={() => {
        if (props.isOff !== true) props.onPress();
      }}
    >
      <Icon name={props.kind} />
    </button>
  );
}

function TrashButton(props: { editor: BlockEditor }) {
  const { editor } = props;
  const isTrashOpen = useStore(editor.workspace, (state) => state.isTrashOpen);
  // While blocks are dragged over it, the trash opens.
  const isOverTrash = useStore(editor.workspace, (state) => state.drag?.isOverTrash === true);
  return (
    <button
      ref={(element) => {
        editor.elements.trashButton = element;
      }}
      type="button"
      className={isOverTrash ? 'rbs-square-button is-open' : 'rbs-square-button'}
      aria-label={editor.findText('editor.trash')}
      data-tip={editor.findText('editor.trash')}
      aria-expanded={isTrashOpen}
      onClick={() => {
        editor.workspace.setState({ isTrashOpen: !isTrashOpen });
      }}
    >
      <Icon name="trash" />
    </button>
  );
}

// Select mode: a tap selects and a drag on empty space draws a box. It is how touch users select.
function SelectButton(props: { editor: BlockEditor }) {
  const { editor } = props;
  const isSelecting = useStore(editor.workspace, (state) => state.isSelecting);
  return (
    <button
      type="button"
      className="rbs-square-button"
      aria-label={editor.findText('editor.select')}
      data-tip={editor.findText('editor.select')}
      aria-pressed={isSelecting}
      onClick={() => {
        editor.workspace.setState({ isSelecting: !isSelecting });
        // The keys that select, like Ctrl or Cmd A, work while the focus is in the workspace.
        if (!isSelecting) editor.elements.workspace?.focus();
      }}
    >
      <Icon name="select" />
    </button>
  );
}

// One button for both ways, so a press keeps its focus. While the blocks are hidden it shows its words, as the way back.
function HideBlocksButton({ editor }: { editor: BlockEditor }) {
  const isHiding = useStore(editor.workspace, (state) => state.isHidingBlocks);
  const words = editor.findText(isHiding ? 'editor.showBlocks' : 'editor.hideBlocks');
  return (
    <button
      type="button"
      className={isHiding ? 'rbs-square-button rbs-show-blocks' : 'rbs-square-button'}
      aria-label={words}
      data-tip={isHiding ? undefined : words}
      onClick={() => {
        hideOrShowBlocks(editor);
      }}
    >
      <Icon name={isHiding ? 'eye' : 'eyeOff'} />
      {isHiding && words}
    </button>
  );
}

/** The buttons in the workspace corner: hide blocks, select, trash, show all blocks, zoom out and zoom in.
 * While the blocks are hidden only Show blocks is left. */
export function WorkspaceButtons({ editor }: { editor: BlockEditor }) {
  const isHiding = useStore(editor.workspace, (state) => state.isHidingBlocks);
  return (
    <div className="rbs-workspace-buttons" data-covers-blocks>
      <HideBlocksButton editor={editor} />
      {!isHiding && <BlockButtons editor={editor} />}
    </div>
  );
}

// The buttons that work on the blocks and the view of them.
function BlockButtons({ editor }: { editor: BlockEditor }) {
  const { findText } = editor;
  const zoom = useStore(editor.workspace, (state) => state.camera.zoom);
  return (
    <>
      <SelectButton editor={editor} />
      <TrashButton editor={editor} />
      <SquareButton
        kind="showAll"
        words={findText('editor.showAll')}
        onPress={() => {
          showAllBlocks(editor);
        }}
      />
      <SquareButton
        kind="minus"
        words={findText('editor.zoomOut')}
        isOff={zoom <= MIN_ZOOM}
        onPress={() => {
          zoomStep(editor, false);
        }}
      />
      <SquareButton
        kind="plus"
        words={findText('editor.zoomIn')}
        isOff={zoom >= MAX_ZOOM}
        onPress={() => {
          zoomStep(editor, true);
        }}
      />
    </>
  );
}

type BubbleProps = {
  editor: BlockEditor;
  block: BlockId;
  label: string;
  words: string;
  opener?: HTMLElement | null;
  // A block's help shows its example under its words.
  example?: (hide: () => void) => ReactNode;
};

// The bubble takes focus when it opens. Escape or Close shuts it and gives focus back to its block.
// A press outside shuts it and leaves focus where the press put it.
function Bubble({ editor, block, label, words, opener, example }: BubbleProps) {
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
      {example?.(hide)}
      <button ref={closeButton} type="button" onClick={close}>
        {editor.findText('editor.close')}
      </button>
    </div>
  );
}

// What a block does, after which plugin it lacks when it lacks one. A grey block has no help of its own.
function helpWords(editor: BlockEditor, block: BlockId, blockName: string): string {
  const failure = findPluginFailure(editor, block);
  const problem = failure === undefined ? '' : pluginFailureWords(editor, failure);
  return `${problem} ${editor.findLook(blockName)?.text.help ?? ''}`.trim();
}

/** The "belongs inside" message for a block, naming the block it works best in. */
export function belongsInsideWords(editor: BlockEditor, blockName: string): string {
  const hint = editor.findLook(blockName)?.definition.belongsInside?.[0] ?? '';
  const block = editor.findLook(hint)?.text.label ?? hint;
  return fillWords(editor.findText('editor.belongsInside'), { block });
}

/** A block's help from its plugin's text, or the "belongs inside" message when its badge was tapped. */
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
        words={helpWords(editor, helpBlock, helpName)}
        example={(hide) => (
          <>
            <BlockExample editor={editor} fullName={helpName} onTakenOut={hide} />
            <TurnOnButton editor={editor} block={helpBlock} onTurnedOn={hide} />
          </>
        )}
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
