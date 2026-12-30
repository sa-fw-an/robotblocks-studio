import type { Project } from '@rbs/plugin-api';
import { hasBadgeEvidence, isLessonDone } from './checks/check-lesson';
import { addLessonPage } from './journal';
import { lessonKey } from './lesson';
import type { Badge, Lesson } from './lesson';
import { LESSONS } from './lessons';
import { awardBadges, completeLesson, recordOf } from './progress';
import type { Awards } from './progress';
import type { Kept } from './read-kept';

/** What a check says: done, a new discovery, or not yet. Its title and lines are words to show. */
export type CheckResult = { kind: 'done' | 'found' | 'notYet'; title: string; lines: string[] };

/** What pressing Check my work gives: what to keep now, and what to tell the learner. */
export type CheckAnswer = { kept: Kept; result: CheckResult };

type Find = (key: string) => string;

function badgeMessage(lesson: Lesson, badge: Badge, find: Find): string {
  return find(lessonKey(lesson, `badges.${badge.name}.message`));
}

/** The lesson's hidden badges the project shows evidence for now. */
export function findDiscoveries(project: Project, lesson: Lesson): Badge[] {
  return lesson.badges
    .slice(1)
    .filter((badge) => hasBadgeEvidence(project, badge.criterion, lesson.check));
}

function doneResult(lesson: Lesson, awards: Awards, find: Find): CheckResult {
  const [ownBadge, ...hidden] = lesson.badges;
  const newHidden = awards.newBadges.filter((badge) => hidden.includes(badge));
  const lines = [
    ownBadge === undefined ? '' : badgeMessage(lesson, ownBadge, find),
    find('result.doneLine'),
    ...newHidden.map((badge) => badgeMessage(lesson, badge, find)),
    ...awards.newIslands.map((island) => find(`islands.${island}.message`)),
  ].filter((line) => line !== '');
  if (awards.newBadges.length === 0) lines.push(find('result.stillShining'));
  const title = lesson.hasDoneTitle ? lessonKey(lesson, 'doneTitle') : 'result.doneTitle';
  return { kind: 'done', title: find(title), lines };
}

/** A found result for new discoveries, or "already saved" when there are none new. */
export function foundResult(lesson: Lesson, newBadges: readonly Badge[], find: Find): CheckResult {
  if (newBadges.length === 0) {
    return {
      kind: 'found',
      title: find('result.alreadyTitle'),
      lines: [find('result.alreadyText')],
    };
  }
  const lines = newBadges.map((badge) => badgeMessage(lesson, badge, find));
  return { kind: 'found', title: find('result.discovery'), lines };
}

function notYetResult(lesson: Lesson, find: Find): CheckResult {
  const title = find(lessonKey(lesson, 'notYet.title'));
  return { kind: 'notYet', title, lines: [find(lessonKey(lesson, 'notYet.text'))] };
}

/** Checks the project against the lesson, as Check my work does. Badges count only once the goal was met. */
export function checkWork(project: Project, lesson: Lesson, kept: Kept, find: Find): CheckAnswer {
  const isDone = isLessonDone(project, lesson.check);
  const evidence = lesson.badges.filter((badge) =>
    hasBadgeEvidence(project, badge.criterion, lesson.check),
  );
  if (isDone) {
    const awards = completeLesson(kept.progress, lesson, evidence, LESSONS);
    const journal = addLessonPage(kept.journal, lesson.number);
    return {
      kept: { ...kept, progress: awards.progress, journal },
      result: doneResult(lesson, awards, find),
    };
  }
  if (!recordOf(kept.progress, lesson).isDone || evidence.length === 0) {
    return { kept, result: notYetResult(lesson, find) };
  }
  const awards = awardBadges(kept.progress, lesson, evidence);
  const result = foundResult(lesson, awards.newBadges, find);
  return { kept: { ...kept, progress: awards.progress }, result };
}
