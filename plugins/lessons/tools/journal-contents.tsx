import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import { listLessonPages } from '../journal';
import type { Journal } from '../journal';
import { lessonKey } from '../lesson';
import { findLesson } from '../lessons';

type Find = (key: string) => string;

/** Which part of the journal shows: its contents, one page, or a new note being written. */
export type JournalPage =
  | { kind: 'contents' }
  | { kind: 'lesson'; lesson: number }
  | { kind: 'note'; id: string }
  | { kind: 'new' };

type PickProps = { number: string; title: string; count: string; pick: () => void };

function PagePick({ number, title, count, pick }: PickProps): ReactNode {
  return (
    <li>
      <button type="button" className="rbs-lessons-pick" onClick={pick}>
        <span className="rbs-lessons-pick-number">{number}</span>
        <span className="rbs-lessons-pick-title">{title}</span>
        <span className="rbs-lessons-pick-badges">{count}</span>
      </button>
    </li>
  );
}

type ContentsProps = { find: Find; journal: Journal; show: (page: JournalPage) => void };

function NoPagesYet({ find }: { find: Find }): ReactNode {
  return (
    <div className="rbs-tool-empty">
      <Icon name="book" />
      <p>
        <strong>{find('journal.empty')}</strong>
      </p>
      <p>{find('journal.emptyText')}</p>
    </div>
  );
}

function LessonPages({ find, journal, show }: ContentsProps): ReactNode {
  const pages = listLessonPages(journal);
  return (
    <section className="rbs-tool-section">
      <h4 className="rbs-tool-heading">{find('journal.islandPages')}</h4>
      {pages.length === 0 && <NoPagesYet find={find} />}
      <ul className="rbs-lessons-picks">
        {pages.map((page, index) => {
          const lesson = findLesson(page.lesson);
          if (lesson === undefined) return null;
          return (
            <PagePick
              key={page.lesson}
              number={find('journal.page').replace('{number}', String(index + 1))}
              title={find(lessonKey(lesson, 'journalTitle'))}
              count={find('journal.noteCount').replace('{count}', String(page.memories.length))}
              pick={() => {
                show({ kind: 'lesson', lesson: page.lesson });
              }}
            />
          );
        })}
      </ul>
    </section>
  );
}

function NotePages({ find, journal, show }: ContentsProps): ReactNode {
  return (
    <section className="rbs-tool-section">
      <h4 className="rbs-tool-heading">{find('journal.myNotes')}</h4>
      {journal.notePages.length === 0 && (
        <p className="rbs-lessons-quiet">{find('journal.noNotes')}</p>
      )}
      <ul className="rbs-lessons-picks">
        {journal.notePages.map((page) => (
          <PagePick
            key={page.id}
            number={find('journal.myNote')}
            title={page.title}
            count={find('journal.entryCount').replace('{count}', String(page.thoughts.length))}
            pick={() => {
              show({ kind: 'note', id: page.id });
            }}
          />
        ))}
      </ul>
    </section>
  );
}

/** The journal's contents: a page for each finished lesson, then the learner's own notes. */
export function JournalContents(props: ContentsProps): ReactNode {
  return (
    <>
      <header className="rbs-lessons-title">
        <h3>{props.find('journal.title')}</h3>
        <p className="rbs-lessons-subtitle">{props.find('journal.intro')}</p>
      </header>
      <LessonPages {...props} />
      <NotePages {...props} />
    </>
  );
}
