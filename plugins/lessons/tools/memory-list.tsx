import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import type { DraftKeeper } from '../drafts';
import type { Memory } from '../journal';
import { DeleteDialog } from './delete-dialog';

type Find = (key: string) => string;

/** What the list may do to the memories it shows. The journal changes outside the list. */
export type MemoryChanges = {
  add: (text: string) => void;
  rewrite: (id: string, text: string) => void;
  remove: (id: string) => void;
};

/** The list's own words, which differ between lesson pages and note pages. */
type Words = { addLabel: string; placeholder: string; addButton: string; empty: string };

type MemoryProps = { memory: Memory; find: Find; changes: MemoryChanges; drafts: DraftKeeper };

function ShownMemory({
  memory,
  find,
  changes,
  edit,
}: MemoryProps & { edit: () => void }): ReactNode {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <li className="rbs-tool-card">
      <p>{memory.text}</p>
      <div className="rbs-lessons-row">
        <button type="button" className="rbs-tool-quiet" onClick={edit}>
          {find('journal.edit')}
        </button>
        <button
          type="button"
          className="rbs-tool-danger"
          onClick={() => {
            setIsAsking(true);
          }}
        >
          {find('journal.delete')}
        </button>
      </div>
      {isAsking && (
        <DeleteDialog
          find={find}
          title={find('journal.deleteEntryTitle')}
          question={find('journal.deleteEntryQuestion')}
          done={() => {
            changes.remove(memory.id);
          }}
          cancel={() => {
            setIsAsking(false);
          }}
        />
      )}
    </li>
  );
}

type EditingProps = MemoryProps & { draft: string; setDraft: (draft: string | undefined) => void };

function EditingMemory({ memory, find, changes, draft, setDraft }: EditingProps): ReactNode {
  const save = () => {
    changes.rewrite(memory.id, draft.trim());
    setDraft(undefined);
  };
  return (
    <li className="rbs-tool-card">
      <textarea
        aria-label={find('journal.edit')}
        rows={3}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
      />
      <div className="rbs-lessons-row">
        <button type="button" disabled={draft.trim() === ''} onClick={save}>
          {find('journal.saveEdit')}
        </button>
        <button
          type="button"
          className="rbs-tool-quiet"
          onClick={() => {
            setDraft(undefined);
          }}
        >
          {find('lesson.cancel')}
        </button>
      </div>
    </li>
  );
}

// A memory shows as words until Edit turns it into a text box holding a draft.
function OneMemory(props: MemoryProps): ReactNode {
  const draft = props.drafts.read(props.memory.id);
  const setDraft = (text: string | undefined) => {
    props.drafts.write(props.memory.id, text);
  };
  if (draft === undefined) {
    return (
      <ShownMemory
        {...props}
        edit={() => {
          setDraft(props.memory.text);
        }}
      />
    );
  }
  return <EditingMemory {...props} draft={draft} setDraft={setDraft} />;
}

type AddMemoryProps = {
  words: Words;
  // The name its draft is kept under.
  box: string;
  drafts: DraftKeeper;
  changes: MemoryChanges;
};

function AddMemory({ words, box, drafts, changes }: AddMemoryProps): ReactNode {
  const text = drafts.read(box) ?? '';
  const boxId = useId();
  return (
    <>
      <label className="rbs-tool-field" htmlFor={boxId}>
        {words.addLabel}
        <textarea
          id={boxId}
          rows={3}
          value={text}
          placeholder={words.placeholder}
          onChange={(event) => {
            drafts.write(box, event.target.value);
          }}
        />
      </label>
      <div className="rbs-lessons-row">
        <button
          type="button"
          disabled={text.trim() === ''}
          onClick={() => {
            changes.add(text.trim());
            drafts.write(box, undefined);
          }}
        >
          {words.addButton}
        </button>
      </div>
    </>
  );
}

type MemoryListProps = AddMemoryProps & { memories: readonly Memory[]; find: Find };

/** Memories to read, change or delete, and a box to add one more. */
export function MemoryList({ memories, find, ...adding }: MemoryListProps): ReactNode {
  const { words, changes, drafts } = adding;
  return (
    <div className="rbs-tool-section">
      {memories.length === 0 && <p className="rbs-lessons-quiet">{words.empty}</p>}
      <ul className="rbs-lessons-memories">
        {memories.map((memory) => (
          <OneMemory key={memory.id} {...{ memory, find, changes, drafts }} />
        ))}
      </ul>
      <AddMemory {...adding} />
    </div>
  );
}
