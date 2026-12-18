import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import type { Memory } from '../journal';

type Find = (key: string) => string;

/** What the list may do to the memories it shows. The journal changes outside the list. */
export type MemoryChanges = {
  add: (text: string) => void;
  rewrite: (id: string, text: string) => void;
  remove: (id: string) => void;
};

/** The list's own words, which differ between lesson pages and note pages. */
type Words = { addLabel: string; placeholder: string; addButton: string; empty: string };

type MemoryProps = { memory: Memory; find: Find; changes: MemoryChanges };

function ShownMemory({
  memory,
  find,
  changes,
  edit,
}: MemoryProps & { edit: () => void }): ReactNode {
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
            changes.remove(memory.id);
          }}
        >
          {find('journal.delete')}
        </button>
      </div>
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
  const [draft, setDraft] = useState<string | undefined>(undefined);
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

function AddMemory({ words, add }: { words: Words; add: (text: string) => void }): ReactNode {
  const [text, setText] = useState('');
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
            setText(event.target.value);
          }}
        />
      </label>
      <div className="rbs-lessons-row">
        <button
          type="button"
          disabled={text.trim() === ''}
          onClick={() => {
            add(text.trim());
            setText('');
          }}
        >
          {words.addButton}
        </button>
      </div>
    </>
  );
}

type MemoryListProps = {
  memories: readonly Memory[];
  words: Words;
  find: Find;
  changes: MemoryChanges;
};

/** Memories to read, change or delete, and a box to add one more. */
export function MemoryList({ memories, words, find, changes }: MemoryListProps): ReactNode {
  return (
    <div className="rbs-tool-section">
      {memories.length === 0 && <p className="rbs-lessons-quiet">{words.empty}</p>}
      <ul className="rbs-lessons-memories">
        {memories.map((memory) => (
          <OneMemory key={memory.id} memory={memory} find={find} changes={changes} />
        ))}
      </ul>
      <AddMemory words={words} add={changes.add} />
    </div>
  );
}
