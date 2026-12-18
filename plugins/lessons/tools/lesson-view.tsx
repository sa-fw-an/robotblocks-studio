import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import { lessonKey } from '../lesson';
import type { Lesson } from '../lesson';
import { findLesson } from '../lessons';
import { recordOf } from '../progress';
import type { Kept } from '../read-kept';
import { BadgeGrid, Rewards } from './badge-grid';
import { CheckResultCard, JournalPrompt } from './check-result';
import { HelpCards } from './help-cards';
import { LessonStory } from './lesson-story';
import type { Status } from './status';
import { useLessonChecks } from './use-lesson-checks';
import type { LessonParts } from './use-lesson-checks';

type Find = (key: string) => string;

/** What one lesson's view needs: the lesson, what is kept, the status line, and where to go next. */
type LessonViewProps = LessonParts & {
  kept: Kept;
  status: Status;
  goBack: () => void;
  openLesson: (lesson: Lesson) => void;
};

type NextProps = { lesson: Lesson; find: Find; open: (lesson: Lesson) => void };

function NextLessonButton({ lesson, find, open }: NextProps): ReactNode {
  const next = findLesson(lesson.number + 1);
  if (next === undefined) return null;
  const name = find('lesson.nextName')
    .replace('{number}', String(next.number))
    .replace('{title}', find(lessonKey(next, 'title')));
  return (
    <button
      type="button"
      className="rbs-lessons-next"
      onClick={() => {
        open(next);
      }}
    >
      <span>{find('lesson.next')}</span>
      <small>{name}</small>
    </button>
  );
}

function LessonBody({ props, find }: { props: LessonViewProps; find: Find }): ReactNode {
  const { lesson, kept } = props;
  return (
    <>
      <header className="rbs-lessons-title">
        <span>{find('list.lesson').replace('{number}', String(lesson.number))}</span>
        <h3>{find(lessonKey(lesson, 'title'))}</h3>
      </header>
      <LessonStory lesson={lesson} find={find} />
      <HelpCards lesson={lesson} find={find} />
      <Rewards lesson={lesson} find={find} />
      <BadgeGrid lesson={lesson} found={recordOf(kept.progress, lesson).badges} find={find} />
      <NextLessonButton lesson={lesson} find={find} open={props.openLesson} />
    </>
  );
}

/** One lesson on the tool recipe: Check my work first, then its story, hints, rewards and badges. */
export function LessonView(props: LessonViewProps): ReactNode {
  const find = (key: string) => props.api.text.find(key);
  const checks = useLessonChecks(props);
  const startOver = () => {
    props.openLesson(props.lesson);
  };
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={{ name: 'check', label: find('lesson.check'), icon: 'check', act: checks.check }}
        others={[{ name: 'back', label: find('lesson.back'), act: props.goBack }]}
        more={{
          label: find('lesson.more'),
          items: [{ name: 'again', label: find('lesson.startOver'), act: startOver }],
        }}
      />
      <div className="rbs-tool-recipe-body rbs-lessons-body">
        {checks.result !== undefined && <CheckResultCard result={checks.result} />}
        {checks.isPrompting && (
          <JournalPrompt find={find} save={checks.saveMemory} skip={checks.skip} />
        )}
        <LessonBody props={props} find={find} />
      </div>
      <ToolStatusLine words={props.status.words} isProblem={props.status.isProblem} />
    </div>
  );
}
