import { useState } from 'react';
import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { ToolAction, ToolMoreMenuProps } from '@rbs/plugin-api';
import type { DraftKeeper } from '../drafts';
import { addNotePage, removeNotePage } from '../journal';
import type { Journal, NotePage } from '../journal';
import { DeleteDialog } from './delete-dialog';
import { JournalContents } from './journal-contents';
import type { JournalPage } from './journal-contents';
import { LessonPageView, NEW_NOTE_BOXES, NewNoteForm, NotePageView } from './journal-pages';
import { ScreenTabs } from './screen-tabs';
import type { Half } from './screen-tabs';
import type { Status } from './status';

type Find = (key: string) => string;

type JournalViewProps = {
  find: Find;
  journal: Journal;
  drafts: DraftKeeper;
  status: Status;
  setStatus: (status: Status) => void;
  changeJournal: (change: (journal: Journal) => Journal) => void;
  chooseHalf: (half: Half) => void;
};

const CONTENTS: JournalPage = { kind: 'contents' };

type Bar = { main: ToolAction; others: ToolAction[]; more?: ToolMoreMenuProps };

// The journal's pages, the new note being written, and what the action bar does on each page.
function useJournalPages(props: JournalViewProps) {
  const { find, drafts, setStatus } = props;
  const [page, setPage] = useState<JournalPage>(CONTENTS);
  const [askingToDelete, setAskingToDelete] = useState<string>();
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
    const typedTitle = drafts.read(NEW_NOTE_BOXES.title)?.trim() ?? '';
    const thought = drafts.read(NEW_NOTE_BOXES.thought)?.trim() ?? '';
    if (typedTitle === '' && thought === '') {
      setStatus({ words: find('journal.blank'), isProblem: true });
      return;
    }
    const title = typedTitle === '' ? find('journal.untitled') : typedTitle;
    changeJournal((before) => addNotePage(before, title, thought), find('journal.noteSaved'));
    drafts.write(NEW_NOTE_BOXES.title, undefined);
    drafts.write(NEW_NOTE_BOXES.thought, undefined);
    setPage(CONTENTS);
  };
  const deleteNote = (id: string) => {
    setAskingToDelete(undefined);
    drafts.write(id, undefined);
    changeJournal((before) => removeNotePage(before, id), find('journal.noteDeleted'));
    setPage(CONTENTS);
  };
  const asking = { askingToDelete, setAskingToDelete, deleteNote };
  return { page, setPage, changeJournal, back, saveNote, ...asking };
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
      pages.setAskingToDelete(page.id);
    },
  };
  return { main: pages.back, others: [], more: { label: find('lesson.more'), items: [remove] } };
}

function ShownPage({ props, pages }: { props: JournalViewProps; pages: Pages }): ReactNode {
  const { find, journal, drafts } = props;
  const { page, changeJournal } = pages;
  if (page.kind === 'contents') {
    return (
      <>
        <ScreenTabs chosen="journal" find={find} choose={props.chooseHalf} />
        <JournalContents find={find} journal={journal} show={pages.setPage} />
      </>
    );
  }
  if (page.kind === 'new') return <NewNoteForm find={find} drafts={drafts} />;
  if (page.kind === 'lesson') {
    const lessonPage = journal.lessonPages[String(page.lesson)];
    if (lessonPage === undefined) return null;
    return <LessonPageView page={lessonPage} {...{ find, changeJournal, drafts }} />;
  }
  const notePage = journal.notePages.find((each) => each.id === page.id);
  if (notePage === undefined) return null;
  return <NotePageView key={notePage.id} page={notePage} {...{ find, changeJournal, drafts }} />;
}

function DeleteNoteDialog({ page, pages, find }: { page: NotePage; pages: Pages; find: Find }) {
  return (
    <DeleteDialog
      find={find}
      title={find('journal.deleteNoteTitle')}
      question={find('journal.deleteNoteQuestion').replace('{title}', () => page.title)}
      done={() => {
        pages.deleteNote(page.id);
      }}
      cancel={() => {
        pages.setAskingToDelete(undefined);
      }}
    />
  );
}

/** The Explorer Journal: a page for each finished lesson, and the learner's own notes. */
export function JournalView(props: JournalViewProps): ReactNode {
  const pages = useJournalPages(props);
  const bar = makeBar(pages, props.find);
  const asked = props.journal.notePages.find((page) => page.id === pages.askingToDelete);
  return (
    <div className="rbs-tool-recipe">
      <ToolActions main={bar.main} others={bar.others} more={bar.more} />
      <div className="rbs-tool-recipe-body rbs-lessons-body">
        <ShownPage props={props} pages={pages} />
      </div>
      <ToolStatusLine words={props.status.words} isProblem={props.status.isProblem} />
      {asked !== undefined && <DeleteNoteDialog page={asked} pages={pages} find={props.find} />}
    </div>
  );
}
