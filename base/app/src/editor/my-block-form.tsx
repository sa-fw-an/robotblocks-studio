import { useEffect, useId, useRef, useState } from 'react';
import type { BlockId } from '@rbs/plugin-api';
import type { KeyboardEvent, SyntheticEvent } from 'react';
import { useStore } from 'zustand';
import type { BlockEditor } from './block-editor';
import { saveMyBlock } from './my-blocks';

type NamingProps = { editor: BlockEditor; block: BlockId };

// Escape closes the form only; it must not also stop the program (09 §7.1).
function closeOnEscape(event: KeyboardEvent, close: () => void): void {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  close();
}

type NameFieldProps = { label: string; name: string; setName: (name: string) => void };

// The name box takes focus with its words chosen, so typing replaces them.
function NameField({ label, name, setName }: NameFieldProps) {
  const nameId = useId();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.select();
  }, []);
  return (
    <>
      <label htmlFor={nameId}>{label}</label>
      <input
        ref={input}
        id={nameId}
        required
        value={name}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
    </>
  );
}

// The name starts as the block's label, so pressing Enter at once still gives a sensible name.
function NamingForm({ editor, block }: NamingProps) {
  const blockName = editor.source.read().blocks[block]?.name ?? '';
  const [name, setName] = useState(editor.findLook(blockName)?.text.label ?? '');
  // Closing gives focus back to the block, as the block's help does (09 §13.1).
  function close(): void {
    editor.workspace.setState({ savingBlock: undefined });
    editor.elements.workspace?.querySelector<HTMLElement>(`[data-block="${block}"]`)?.focus();
  }
  function save(event: SyntheticEvent): void {
    event.preventDefault();
    if (name.trim() === '') return;
    saveMyBlock(editor, block, name.trim());
    close();
  }
  return (
    <form
      role="dialog"
      aria-label={editor.findText('editor.myBlocks.saveTitle')}
      className="rbs-bubble rbs-my-block-form"
      onSubmit={save}
      onKeyDown={(event) => {
        closeOnEscape(event, close);
      }}
    >
      <NameField
        label={editor.findText('editor.myBlocks.nameLabel')}
        name={name}
        setName={setName}
      />
      <button type="submit">{editor.findText('editor.myBlocks.save')}</button>
      <button type="button" onClick={close}>
        {editor.findText('editor.myBlocks.cancel')}
      </button>
    </form>
  );
}

/** "Save to My Blocks" asks for a name, then keeps a copy of the stack in this browser (08 §9). */
export function SaveMyBlockForm({ editor }: { editor: BlockEditor }) {
  const block = useStore(editor.workspace, (state) => state.savingBlock);
  return block === undefined ? null : <NamingForm key={block} editor={editor} block={block} />;
}
