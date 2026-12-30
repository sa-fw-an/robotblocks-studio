import type { ReactNode } from 'react';
import { Icon, ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { ToolAction } from '@rbs/plugin-api';
import { ISLANDS, lessonKey } from '../lesson';
import type { Island, Lesson } from '../lesson';
import { LESSONS } from '../lessons';
import { recordOf } from '../progress';
import type { Progress } from '../progress';
import { ScreenTabs } from './screen-tabs';
import type { Half } from './screen-tabs';
import type { Status } from './status';

type Find = (key: string) => string;

type LessonListProps = {
  find: Find;
  progress: Progress;
  status: Status;
  openLesson: (lesson: Lesson) => void;
  chooseHalf: (half: Half) => void;
};

function StoryIntro({ find }: { find: Find }): ReactNode {
  return (
    <section className="rbs-tool-card rbs-lessons-intro">
      <h3>{find('story.title')}</h3>
      <p className="rbs-lessons-subtitle">{find('story.subtitle')}</p>
      <h4 className="rbs-tool-heading">{find('story.heading')}</h4>
      <ul className="rbs-lessons-team">
        <li>{find('story.lyra')}</li>
        <li>{find('story.choon')}</li>
      </ul>
      <p>{find('story.1')}</p>
      <p>{find('story.2')}</p>
    </section>
  );
}

function IslandBadges({ islands, find }: { islands: readonly Island[]; find: Find }): ReactNode {
  if (islands.length === 0) return null;
  return (
    <section className="rbs-tool-section">
      <h4 className="rbs-tool-heading">{find('list.islandBadges')}</h4>
      <ul className="rbs-lessons-badges">
        {islands.map((island) => (
          <li key={island} data-found>
            <Icon name="compass" />
            <span>{find(`islands.${island}.badge`)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function LessonButton(props: {
  lesson: Lesson;
  progress: Progress;
  find: Find;
  open: (lesson: Lesson) => void;
}) {
  const { lesson, find } = props;
  const record = recordOf(props.progress, lesson);
  const badgeCount = find('list.badgeCount')
    .replace('{count}', String(record.badges.length))
    .replace('{total}', String(lesson.badges.length));
  return (
    <li>
      <button
        type="button"
        className="rbs-lessons-pick"
        data-done={record.isDone || undefined}
        onClick={() => {
          props.open(lesson);
        }}
      >
        <span className="rbs-lessons-pick-number">
          {find('list.lesson').replace('{number}', String(lesson.number))}
        </span>
        <span className="rbs-lessons-pick-title">{find(lessonKey(lesson, 'title'))}</span>
        <span className="rbs-lessons-pick-badges">
          {record.isDone && <Icon name="check" />}
          {record.isDone && <span className="rbs-hidden">{find('list.done')}</span>}
          {badgeCount}
        </span>
      </button>
    </li>
  );
}

// The first lesson not done yet, so Continue picks up where the learner left off.
function continueAction(props: LessonListProps): ToolAction {
  const isDone = (lesson: Lesson) => recordOf(props.progress, lesson).isDone;
  const next = LESSONS.find((lesson) => !isDone(lesson)) ?? LESSONS[0];
  return {
    name: 'continue',
    label: props.find(LESSONS.some(isDone) ? 'list.continue' : 'list.start'),
    icon: 'next',
    isDisabled: next === undefined,
    act: () => {
      if (next !== undefined) props.openLesson(next);
    },
  };
}

function IslandLessons(props: LessonListProps & { island: Island }): ReactNode {
  const { find, island } = props;
  return (
    <section className="rbs-tool-section">
      <h4 className="rbs-tool-heading">{find(`islands.${island}.name`)}</h4>
      <ul className="rbs-lessons-picks">
        {LESSONS.filter((lesson) => lesson.island === island).map((lesson) => (
          <LessonButton
            key={lesson.number}
            lesson={lesson}
            progress={props.progress}
            find={find}
            open={props.openLesson}
          />
        ))}
      </ul>
    </section>
  );
}

/** The quest: its story, the island badges found, and every lesson grouped by island. */
export function LessonList(props: LessonListProps): ReactNode {
  const { find, status } = props;
  return (
    <div className="rbs-tool-recipe">
      <ToolActions main={continueAction(props)} />
      <div className="rbs-tool-recipe-body rbs-lessons-body">
        <ScreenTabs chosen="lessons" find={find} choose={props.chooseHalf} />
        <StoryIntro find={find} />
        <IslandBadges islands={props.progress.islands} find={find} />
        {ISLANDS.map((island) => (
          <IslandLessons key={island} {...props} island={island} />
        ))}
      </div>
      <ToolStatusLine words={status.words} isProblem={status.isProblem} />
    </div>
  );
}
