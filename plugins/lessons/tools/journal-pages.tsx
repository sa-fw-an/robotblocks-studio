import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { lessonBox } from '../drafts';
import type { DraftKeeper } from '../drafts';
import { addMemory, changeMemories, changeNotePage, removeMemory, rewriteMemory } from '../journal';
import type { Journal, LessonPage, Memory, NotePage } from '../journal';
import { lessonKey, numbersUpTo } from '../lesson';
import { findLesson } from '../lessons';
import { MemoryList } from './memory-list';
import type { MemoryChanges } from './memory-list';

type Find = (key: string) => string;
type ChangeJournal = (change: (journal: Journal) => Journal, doneWords: string) => void;

function memoryChanges(
  changeList: (
    change: (memories: readonly Memory[]) => readonly Memory[],
    doneWords: string,
  ) => void,
  find: Find,
): MemoryChanges {
  return {
    add: (text) => {
      changeList((memories) => addMemory(memories, text), find('journal.added'));
    },
    rewrite: (id, text) => {
      changeList((memories) => rewriteMemory(memories, id, text), find('journal.updated'));
    },
    remove: (id) => {
      changeList((memories) => removeMemory(memories, id), find('journal.removed'));
    },
  };
}

type PageParts = { find: Find; changeJournal: ChangeJournal; drafts: DraftKeeper };
type LessonPageViewProps = PageParts & { page: LessonPage };

/** A finished lesson's page: what it taught, and the learner's memories of it. */
export function LessonPageView(props: LessonPageViewProps): ReactNode {
  const { page, find, changeJournal, drafts } = props;
  const lesson = findLesson(page.lesson);
  if (lesson === undefined) return null;
  const changes = memoryChanges((change, words) => {
    changeJournal((journal) => changeMemories(journal, page.lesson, change), words);
  }, find);
  return (
    <>
      <header className="rbs-lessons-title">
        <span>{find(`islands.${lesson.island}.name`)}</span>
        <h3>{find(lessonKey(lesson, 'journalTitle'))}</h3>
      </header>
      <section className="rbs-tool-section">
        <h4 className="rbs-tool-heading">{find('journal.learned')}</h4>
        <ul className="rbs-lessons-learned">
          {numbersUpTo(lesson.learnedCount).map((number) => (
            <li key={number}>{find(lessonKey(lesson, `learned.${number}`))}</li>
          ))}
        </ul>
      </section>
      <MemoryList
        memories={page.memories}
        find={find}
        changes={changes}
        box={lessonBox(page.lesson)}
        drafts={drafts}
        words={{
          addLabel: find('journal.addMemory'),
          placeholder: find('journal.memoryPlaceholder'),
          addButton: find('journal.addMemoryButton'),
          empty: find('journal.noMemories'),
        }}
      />
    </>
  );
}

type NotePageViewProps = PageParts & { page: NotePage };

// The title is kept when the box loses focus, so every letter typed is not its own change.
function NoteTitle({ page, find, changeJournal }: NotePageViewProps): ReactNode {
  const [title, setTitle] = useState(page.title);
  const titleId = useId();
  const keepTitle = () => {
    const kept = title.trim() === '' ? find('journal.untitled') : title.trim();
    if (kept === page.title) return;
    const rename = (each: NotePage) => ({ ...each, title: kept });
    changeJournal((journal) => changeNotePage(journal, page.id, rename), find('journal.updated'));
  };
  return (
    <label className="rbs-tool-field" htmlFor={titleId}>
      {find('journal.titleLabel')}
      <input
        id={titleId}
        value={title}
        onChange={(event) => {
          setTitle(event.target.value);
        }}
        onBlur={keepTitle}
      />
    </label>
  );
}

/** One of the learner's own note pages: its title and thoughts. */
export function NotePageView(props: NotePageViewProps): ReactNode {
  const { page, find, changeJournal, drafts } = props;
  const changes = memoryChanges((change, words) => {
    const changeThoughts = (each: NotePage) => ({ ...each, thoughts: change(each.thoughts) });
    changeJournal((journal) => changeNotePage(journal, page.id, changeThoughts), words);
  }, find);
  return (
    <>
      <NoteTitle {...props} />
      <MemoryList
        memories={page.thoughts}
        find={find}
        changes={changes}
        box={page.id}
        drafts={drafts}
        words={{
          addLabel: find('journal.addThought'),
          placeholder: find('journal.morePlaceholder'),
          addButton: find('journal.addEntry'),
          empty: find('journal.noMemories'),
        }}
      />
    </>
  );
}

/** The boxes of a new note page: their drafts are its words until it is saved. */
export const NEW_NOTE_BOXES = { title: 'newNoteTitle', thought: 'newNoteThought' };

type NewNoteFormProps = { find: Find; drafts: DraftKeeper };

/** The fields of a new note page: a title and a first thought. Save note in the action bar keeps it. */
export function NewNoteForm({ find, drafts }: NewNoteFormProps): ReactNode {
  const titleId = useId();
  const thoughtId = useId();
  return (
    <div className="rbs-tool-section">
      <label className="rbs-tool-field" htmlFor={titleId}>
        {find('journal.titleLabel')}
        <input
          id={titleId}
          value={drafts.read(NEW_NOTE_BOXES.title) ?? ''}
          placeholder={find('journal.titlePlaceholder')}
          onChange={(event) => {
            drafts.write(NEW_NOTE_BOXES.title, event.target.value);
          }}
        />
      </label>
      <label className="rbs-tool-field" htmlFor={thoughtId}>
        {find('journal.firstThought')}
        <textarea
          id={thoughtId}
          rows={4}
          value={drafts.read(NEW_NOTE_BOXES.thought) ?? ''}
          placeholder={find('journal.thoughtPlaceholder')}
          onChange={(event) => {
            drafts.write(NEW_NOTE_BOXES.thought, event.target.value);
          }}
        />
      </label>
    </div>
  );
}
