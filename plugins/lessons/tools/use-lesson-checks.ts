import { useEffect, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { checkWork, findDiscoveries, foundResult } from '../check-work';
import type { CheckResult } from '../check-work';
import { addMemory, changeMemories } from '../journal';
import type { Memory } from '../journal';
import type { Badge, Lesson } from '../lesson';
import { awardBadges } from '../progress';
import type { Status } from './status';
import type { ChangeKept } from './use-kept';

/** What the checks of one lesson work with. */
export type LessonParts = {
  api: PluginApi;
  lesson: Lesson;
  changeKept: ChangeKept;
  setStatus: (status: Status) => void;
};

/** What a lesson's checks show, and what its buttons do. */
type LessonChecks = {
  result: CheckResult | undefined;
  isPrompting: boolean;
  check: () => void;
  saveMemory: (text: string) => void;
  skip: () => void;
};

// Hidden badges are found while the learner builds, without pressing Check my work.
function useDiscoveryWatch(props: LessonParts, show: (result: CheckResult) => void): void {
  const { api, lesson, changeKept } = props;
  useEffect(
    () =>
      api.messages.on('program.changed', () => {
        let newBadges: readonly Badge[] = [];
        changeKept((kept) => {
          const found = findDiscoveries(api.program.read(), lesson);
          const awards = awardBadges(kept.progress, lesson, found);
          newBadges = awards.newBadges;
          return newBadges.length === 0 ? kept : { ...kept, progress: awards.progress };
        });
        const find = (key: string) => api.text.find(key);
        if (newBadges.length > 0) show(foundResult(lesson, newBadges, find));
      }),
    [api, lesson, changeKept, show],
  );
}

/** Check my work, the badge watch, and the journal question that follows a finished lesson. */
export function useLessonChecks(props: LessonParts): LessonChecks {
  const { api, lesson, changeKept, setStatus } = props;
  const find = (key: string) => api.text.find(key);
  const [result, setResult] = useState<CheckResult | undefined>(undefined);
  const [isPrompting, setIsPrompting] = useState(false);
  useDiscoveryWatch(props, setResult);
  const check = () => {
    let answer: CheckResult | undefined;
    changeKept((before) => {
      const checked = checkWork(api.program.read(), lesson, before, find);
      answer = checked.result;
      return checked.kept;
    });
    if (answer === undefined) return;
    setResult(answer);
    setIsPrompting(answer.kind === 'done');
    setStatus({ words: answer.title, isProblem: false });
  };
  const saveMemory = (text: string) => {
    changeKept((before) => {
      const add = (memories: readonly Memory[]) => addMemory(memories, text);
      return { ...before, journal: changeMemories(before.journal, lesson.number, add) };
    });
    setIsPrompting(false);
    setStatus({ words: find('prompt.saved'), isProblem: false });
  };
  const skip = () => {
    setIsPrompting(false);
    setStatus({ words: find('prompt.skipped'), isProblem: false });
  };
  return { result, isPrompting, check, saveMemory, skip };
}
