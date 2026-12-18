import { useState } from 'react';
import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { ToolAction, ToolMoreMenuProps } from '@rbs/plugin-api';
import { addNotePage, removeNotePage } from '../journal';
import type { Journal } from '../journal';
import { JournalContents } from './journal-contents';
import type { JournalPage } from './journal-contents';
import { LessonPageView, NewNoteForm, NotePageView } from './journal-pages';
import type { NoteDraft } from './journal-pages';
import { ScreenTabs } from './screen-tabs';
import type { Half } from './screen-tabs';
import type { Status } from './status';

type Find = (key: string) => string;

type JournalViewProps = {
  find: Find;
  journal: Journal;
  status: Status;
  setStatus: (status: Status) => void;
  changeJournal: (change: (journal: Journal) => Journal) => void;
  chooseHalf: (half: Half) => void;
};

const CONTENTS: JournalPage = { kind: 'contents' };
const NO_DRAFT: NoteDraft = { title: '', thought: '' };

type Bar = { main: ToolAction; others: ToolAction[]; more?: ToolMoreMenuProps };

// The journal's pages, the new note being written, and what the action bar does on each page.
function useJournalPages(props: JournalViewProps) {
  const { find, setStatus } = props;
  const [page, setPage] = useState<JournalPage>(CONTENTS);
  const [draft, setDraft] = useState<NoteDraft>(NO_DRAFT);
  const changeJournal = (change: (journal: Journal) => Journal, doneWords: string) => {
    props.changeJournal(change);
    setStatus({ words: doneWords, isProblem: false });
  };
  const back: ToolAction = {
    name: 'back',
    label: find('journal.back'),
    icon: 'previous',
    act: () => {
      setPage(CONTENTS);
    },
  };
  const saveNote = () => {
    if (draft.title.trim() === '' && draft.thought.trim() === '') {
      setStatus({ words: find('journal.blank'), isProblem: true });
      return;
    }
    const title = draft.title.trim() === '' ? find('journal.untitled') : draft.title.trim();
    changeJournal(
      (before) => addNotePage(before, title, draft.thought.trim()),
      find('journal.noteSaved'),
    );
    setDraft(NO_DRAFT);
    setPage(CONTENTS);
  };
  const deleteNote = (id: string) => {
    changeJournal((before) => removeNotePage(before, id), find('journal.noteDeleted'));
    setPage(CONTENTS);
  };
  return { page, setPage, draft, setDraft, changeJournal, back, saveNote, deleteNote };
}

type Pages = ReturnType<typeof useJournalPages>;

// Each page has one main action: a new note on the contents, Save note on a new note, and back elsewhere.
function makeBar(pages: Pages, find: Find): Bar {
  const { page } = pages;
  if (page.kind === 'contents') {
    const act = () => {
      pages.setPage({ kind: 'new' });
    };
    return {
      main: { name: 'newNote', label: find('journal.newNote'), icon: 'plus', act },
      others: [],
    };
  }
  if (page.kind === 'new') {
    const main: ToolAction = {
      name: 'saveNote',
      label: find('journal.saveNote'),
      icon: 'save',
      act: pages.saveNote,
    };
    return { main, others: [pages.back] };
  }
  if (page.kind === 'lesson') return { main: pages.back, others: [] };
  const remove: ToolAction = {
    name: 'deleteNote',
    label: find('journal.deleteNote'),
    icon: 'trash',
    act: () => {
      pages.deleteNote(page.id);
    },
  };
  return { main: pages.back, others: [], more: { label: find('lesson.more'), items: [remove] } };
}

function ShownPage({ props, pages }: { props: JournalViewProps; pages: Pages }): ReactNode {
  const { find, journal } = props;
  const { page, changeJournal } = pages;
  if (page.kind === 'contents') {
    return (
      <>
        <ScreenTabs chosen="journal" find={find} choose={props.chooseHalf} />
        <JournalContents find={find} journal={journal} show={pages.setPage} />
      </>
    );
  }
  if (page.kind === 'new')
    return <NewNoteForm find={find} draft={pages.draft} change={pages.setDraft} />;
  if (page.kind === 'lesson') {
    const lessonPage = journal.lessonPages[String(page.lesson)];
    if (lessonPage === undefined) return null;
    return <LessonPageView page={lessonPage} find={find} changeJournal={changeJournal} />;
  }
  const notePage = journal.notePages.find((each) => each.id === page.id);
  if (notePage === undefined) return null;
  return (
    <NotePageView key={notePage.id} page={notePage} find={find} changeJournal={changeJournal} />
  );
}

/** The Explorer Journal: a page for each finished lesson, and the learner's own notes. */
export function JournalView(props: JournalViewProps): ReactNode {
  const pages = useJournalPages(props);
  const bar = makeBar(pages, props.find);
  return (
    <div className="rbs-tool-recipe">
      <ToolActions main={bar.main} others={bar.others} more={bar.more} />
      <div className="rbs-tool-recipe-body rbs-lessons-body">
        <ShownPage props={props} pages={pages} />
      </div>
      <ToolStatusLine words={props.status.words} isProblem={props.status.isProblem} />
    </div>
  );
}
