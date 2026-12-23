import './selection-bar.css';
import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Icon } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { useAccess } from '../access/access-provider';
import { useProject } from '../window/use-project';
import { selectedWords } from './announce-selection';
import type { BlockEditor } from './block-editor';
import { depthUnderBar } from './block-in-view';
import { panView } from './pan-zoom';
import { listSelectedBlocks } from './selection';
import { actOnSelection, pressSelectionKey } from './selection-keys';
import type { SelectionAction } from './selection-keys';

// How far a selected block is moved clear of the bar, in screen px.
const CLEAR_GAP = 12;

function CutIcon() {
  return (
    <svg className="rbs-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.2 8 20 19M8.2 16 20 5" />
    </svg>
  );
}

type BarAction = { action: SelectionAction; words: string; icon: ReactNode };

const BAR_ACTIONS: readonly BarAction[] = [
  { action: 'duplicate', words: 'editor.duplicate', icon: <Icon name="duplicate" /> },
  { action: 'copy', words: 'editor.copy', icon: <Icon name="copy" /> },
  { action: 'cut', words: 'editor.selection.cut', icon: <CutIcon /> },
  { action: 'delete', words: 'editor.delete', icon: <Icon name="trash" /> },
];

// The keyboard goes back to the blocks: a pressed button may leave with the selection, and only the workspace pastes.
function focusBlocks(editor: BlockEditor): void {
  editor.elements.workspace?.focus({ preventScroll: true });
}

function ActionButton(props: { action: BarAction; words: string; press: () => void }) {
  const { action, words, press } = props;
  return (
    <button
      type="button"
      className="rbs-square-button rbs-selection-button"
      aria-label={words}
      data-tip={words}
      data-action={action.action}
      onClick={press}
    >
      {action.icon}
      <span>{words}</span>
    </button>
  );
}

function SelectionButtons(props: {
  editor: BlockEditor;
  press: (action: SelectionAction) => void;
}) {
  const { editor, press } = props;
  const clearWords = editor.findText('editor.selection.clear');
  return (
    <>
      <div className="rbs-selection-actions">
        {BAR_ACTIONS.map((action) => (
          <ActionButton
            key={action.action}
            action={action}
            words={editor.findText(action.words)}
            press={() => {
              press(action.action);
            }}
          />
        ))}
      </div>
      <button
        type="button"
        className="rbs-square-button rbs-selection-clear"
        aria-label={clearWords}
        data-tip={clearWords}
        onClick={() => {
          press('clear');
        }}
      >
        <Icon name="close" />
      </button>
    </>
  );
}

// Leaves select mode.
function DoneButton({ editor }: { editor: BlockEditor }) {
  return (
    <button
      type="button"
      className="rbs-square-button rbs-selection-done"
      onClick={() => {
        editor.workspace.setState({ isSelecting: false });
        focusBlocks(editor);
      }}
    >
      {editor.findText('editor.selection.done')}
    </button>
  );
}

// The block selected last moves up when the bar would cover it.
function useKeepClear(editor: BlockEditor, bar: RefObject<HTMLDivElement | null>): void {
  const last = useStore(editor.view, (state) => state.selection.at(-1));
  useEffect(() => {
    if (last === undefined || bar.current === null) return;
    const depth = depthUnderBar(editor, last, bar.current);
    if (depth > 0) panView(editor, { x: 0, y: -depth - CLEAR_GAP });
  }, [editor, bar, last]);
}

/** What can be done with the selected blocks, in the workspace's bottom corner. In select mode with nothing
 * selected it says how to select. It is away while blocks are dragged. */
export function SelectionBar({ editor }: { editor: BlockEditor }) {
  const bar = useRef<HTMLDivElement>(null);
  const { announcer } = useAccess().state;
  const project = useProject(editor.source);
  const selection = useStore(editor.view, (state) => state.selection);
  const isSelecting = useStore(editor.workspace, (state) => state.isSelecting);
  const isDragging = useStore(editor.workspace, (state) => state.drag !== undefined);
  useKeepClear(editor, bar);
  const count = listSelectedBlocks(project, selection).size;
  const canSelect = isSelecting && project.stacks.length > 0;
  if (isDragging || (count === 0 && !canSelect)) return null;
  const words =
    count === 0 ? editor.findText('editor.selection.hint') : selectedWords(editor.findText, count);
  function press(action: SelectionAction): void {
    actOnSelection(editor, announcer, action);
    focusBlocks(editor);
  }
  return (
    <div
      ref={bar}
      role="group"
      aria-label={words}
      className="rbs-selection-bar"
      data-covers-blocks
      onKeyDown={(event) => {
        if (pressSelectionKey(editor, announcer, event)) focusBlocks(editor);
      }}
    >
      <p>{words}</p>
      {count === 0 ? (
        <DoneButton editor={editor} />
      ) : (
        <SelectionButtons editor={editor} press={press} />
      )}
    </div>
  );
}
