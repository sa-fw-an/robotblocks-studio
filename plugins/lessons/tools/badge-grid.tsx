import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import { lessonKey, numbersUpTo, REWARD_COUNT } from '../lesson';
import type { Lesson } from '../lesson';

type Find = (key: string) => string;

/** The lesson's quest rewards, as a short list. */
export function Rewards({ lesson, find }: { lesson: Lesson; find: Find }): ReactNode {
  return (
    <section className="rbs-tool-section">
      <h4 className="rbs-tool-heading">{find('lesson.rewards')}</h4>
      <ul className="rbs-lessons-rewards">
        {numbersUpTo(REWARD_COUNT).map((number) => (
          <li key={number}>{find(lessonKey(lesson, `rewards.${number}`))}</li>
        ))}
      </ul>
    </section>
  );
}

type BadgeGridProps = { lesson: Lesson; found: readonly string[]; find: Find };

/** Every badge of the lesson; the ones found have a soft accent fill and a tick. */
export function BadgeGrid({ lesson, found, find }: BadgeGridProps): ReactNode {
  return (
    <section className="rbs-tool-section">
      <h4 className="rbs-tool-heading">{find('lesson.discoveries')}</h4>
      <ul className="rbs-lessons-badges">
        {lesson.badges.map((badge) => {
          const isFound = found.includes(badge.name);
          const label = find(lessonKey(lesson, `badges.${badge.name}.label`));
          return (
            <li key={badge.name} data-found={isFound || undefined}>
              {isFound && <Icon name="check" />}
              <span>{label}</span>
              <span className="rbs-hidden">
                {find(isFound ? 'lesson.found' : 'lesson.notFound')}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
