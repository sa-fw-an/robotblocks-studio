import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { withDraft } from '../drafts';
import type { DraftKeeper } from '../drafts';
import type { Journal } from '../journal';
import { lessonKey } from '../lesson';
import type { Lesson } from '../lesson';
import { findLesson } from '../lessons';
import type { Kept } from '../read-kept';
import { JournalView } from './journal-view';
import { LessonList } from './lesson-list';
import { LessonView } from './lesson-view';
import { useKept } from './use-kept';
import type { ChangeKept } from './use-kept';
import { useLessonOpening } from './use-lesson-opening';
import '../lessons.css';

type AskProps = { api: PluginApi; lesson: Lesson; open: () => void; cancel: () => void };

function AskToReplace({ api, lesson, open, cancel }: AskProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  return (
    <DialogBox
      role="alertdialog"
      title={find(lessonKey(lesson, 'title'))}
      confirm={{ words: find('lesson.replace'), press: open }}
      cancel={{ words: find('lesson.cancel'), press: cancel }}
    >
      <p>{find('lesson.askReplace')}</p>
    </DialogBox>
  );
}

type ScreenProps = {
  api: PluginApi;
  kept: Kept;
  changeKept: ChangeKept;
  opening: ReturnType<typeof useLessonOpening>;
};

// The screen the tool shows now: the lesson list, one lesson, or the journal.
function ShownScreen({ api, kept, changeKept, opening }: ScreenProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  const { screen, status, setStatus, askToOpen, chooseHalf } = opening;
  const drafts: DraftKeeper = {
    read: (box) => kept.drafts[box],
    write: (box, text) => {
      changeKept((before) => ({ ...before, drafts: withDraft(before.drafts, box, text) }));
    },
  };
  const shared = { find, status, chooseHalf };
  if (screen.kind === 'list') {
    return <LessonList {...shared} progress={kept.progress} openLesson={askToOpen} />;
  }
  if (screen.kind === 'journal') {
    const changeJournal = (change: (journal: Journal) => Journal) => {
      changeKept((before) => ({ ...before, journal: change(before.journal) }));
    };
    return (
      <JournalView
        {...shared}
        journal={kept.journal}
        drafts={drafts}
        setStatus={setStatus}
        changeJournal={changeJournal}
      />
    );
  }
  const lesson = findLesson(screen.number);
  if (lesson === undefined) return null;
  return (
    <LessonView
      key={lesson.number}
      api={api}
      lesson={lesson}
      kept={kept}
      drafts={drafts}
      changeKept={changeKept}
      status={status}
      setStatus={setStatus}
      goBack={() => {
        chooseHalf('lessons');
      }}
      openLesson={askToOpen}
    />
  );
}

/** The Lessons tool: the island quest's lessons, each with Check my work, and the Explorer Journal. */
export function LessonsTool({ api, toolWindow }: ToolProps): ReactNode {
  const [kept, changeKept] = useKept(toolWindow);
  const opening = useLessonOpening(api);
  const { asking } = opening;
  return (
    <>
      <ShownScreen api={api} kept={kept} changeKept={changeKept} opening={opening} />
      {asking !== undefined && (
        <AskToReplace
          api={api}
          lesson={asking}
          open={() => {
            opening.open(asking);
          }}
          cancel={opening.cancelAsking}
        />
      )}
    </>
  );
}
