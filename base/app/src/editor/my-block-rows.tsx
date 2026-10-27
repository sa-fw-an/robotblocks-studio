import { useMemo } from 'react';
import type { KeyboardEvent } from 'react';
import { useStore } from 'zustand';
import { fillWords } from '../window/language-files';
import type { BlockEditor } from './block-editor';
import type { StackLayout } from './layout-types';
import { findPluginsOff, myBlockToMoving, removeMyBlock } from './my-blocks';
import type { MyBlock } from './my-blocks';
import { addToView, PaletteFrame, usePaletteRowPress } from './palette-blocks';

/** The tree row name of the My Blocks heading, which opens and closes like a plugin's. */
export const MY_BLOCKS_KEY = 'myBlocks';

/** The tree row name of one My Block, by its place in the list. */
export function myBlockKey(index: number): string {
  return `myBlock:${index}`;
}

type MyBlockRowProps = {
  editor: BlockEditor;
  myBlock: MyBlock;
  index: number;
  isTabStop: boolean;
};

type RowParts = MyBlockRowProps & { remove: () => void };

// Enter adds it in view, like a tap; Delete takes it out of My Blocks. The key is then used up.
function pressMyBlockKey(event: KeyboardEvent, add: () => void, remove: () => void): void {
  if (event.key === 'Enter') add();
  else if (event.key === 'Delete' || event.key === 'Backspace') remove();
  else return;
  event.preventDefault();
}

function rowProps({ index, isTabStop }: MyBlockRowProps) {
  return {
    role: 'treeitem',
    'aria-level': 2,
    'data-key': myBlockKey(index),
    tabIndex: isTabStop ? 0 : -1,
  };
}

// A plugin it needs is off: greyed out with that plugin's name, and it can't be used (08 §9).
function UnusableRow(props: RowParts & { pluginsOff: string[] }) {
  const { editor, myBlock, remove } = props;
  const needs = fillWords(editor.findText('editor.myBlocks.needs'), {
    plugin: props.pluginsOff.join(', '),
  });
  return (
    <li
      {...rowProps(props)}
      aria-disabled="true"
      className="rbs-palette-block rbs-my-block-off"
      onKeyDown={(event) => {
        pressMyBlockKey(event, () => undefined, remove);
      }}
    >
      <span className="rbs-my-block-name">{myBlock.name}</span>
      <span className="rbs-my-block-name">{needs}</span>
    </li>
  );
}

// Tap or Enter adds plain copies in view; a drag takes them out, like a palette block (08 §5, §9).
function UsableRow(props: RowParts & { layout: StackLayout }) {
  const { editor, myBlock, remove } = props;
  const scale = useStore(editor.workspace, (state) => state.blockScale);
  const makeMoving = () => myBlockToMoving(editor, myBlock.text);
  const press = usePaletteRowPress(editor, makeMoving);
  const add = () => {
    addToView(editor, makeMoving);
  };
  return (
    <li
      {...rowProps(props)}
      className="rbs-palette-block"
      {...press}
      onKeyDown={(event) => {
        pressMyBlockKey(event, add, remove);
      }}
    >
      <span className="rbs-my-block-name">{myBlock.name}</span>
      <PaletteFrame layout={props.layout} scale={scale} />
    </li>
  );
}

// Drawn from a copy laid out once; the drag and the tap each make their own copy, with new ids.
function useMyBlockLayout(editor: BlockEditor, text: string) {
  return useMemo(() => {
    const moving = myBlockToMoving(editor, text);
    if (moving === undefined) return undefined;
    const layout = editor.layoutMoving(editor.source.read(), moving);
    return { layout, pluginsOff: findPluginsOff(editor, moving) };
  }, [editor, text]);
}

/** One My Block in the palette tree. Delete takes it out of My Blocks; projects keep their copies (08 §9). */
export function MyBlockRow(props: MyBlockRowProps) {
  const { editor, index } = props;
  const drawn = useMyBlockLayout(editor, props.myBlock.text);
  if (drawn === undefined) return null;
  const remove = () => {
    removeMyBlock(editor.userSettings, index);
  };
  if (drawn.pluginsOff.length > 0) {
    return <UnusableRow {...props} remove={remove} pluginsOff={drawn.pluginsOff} />;
  }
  return <UsableRow {...props} remove={remove} layout={drawn.layout} />;
}
