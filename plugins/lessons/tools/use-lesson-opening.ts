import { useState } from 'react';
import { isUntouchedProject } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { Lesson } from '../lesson';
import { findMissingPlugins, openLessonStep } from '../open-lesson';
import type { Half } from './screen-tabs';
import type { Status } from './status';

/** What the tool shows: the list of lessons, one lesson, or the journal. */
export type Screen = { kind: 'list' } | { kind: 'lesson'; number: number } | { kind: 'journal' };

const QUIET: Status = { words: '', isProblem: false };

// Puts the lesson's blocks in the workspace, unless a plugin they need is off.
function loadLesson(api: PluginApi, lesson: Lesson): Status {
  const missing = findMissingPlugins(api, lesson.starter);
  if (missing.length > 0) {
    const words = api.text.find('lesson.needsPlugins').replace('{plugins}', missing.join(', '));
    return { words, isProblem: true };
  }
  api.program.apply(openLessonStep(api.program.read(), lesson));
  return { words: api.text.find('lesson.loaded'), isProblem: false };
}

/** Which screen shows, the status line, and opening lessons: asking first when the workspace has blocks. */
export function useLessonOpening(api: PluginApi) {
  const [screen, setScreen] = useState<Screen>({ kind: 'list' });
  const [status, setStatus] = useState<Status>(QUIET);
  const [asking, setAsking] = useState<Lesson | undefined>(undefined);
  const open = (lesson: Lesson) => {
    setAsking(undefined);
    setStatus(loadLesson(api, lesson));
    setScreen({ kind: 'lesson', number: lesson.number });
  };
  // Opening a lesson replaces the workspace, so it asks first unless there is nothing of the user's in it.
  const askToOpen = (lesson: Lesson) => {
    const project = api.program.read();
    if (project.stacks.length === 0 || isUntouchedProject(project)) open(lesson);
    else setAsking(lesson);
  };
  const chooseHalf = (half: Half) => {
    setStatus(QUIET);
    setScreen(half === 'journal' ? { kind: 'journal' } : { kind: 'list' });
  };
  const cancelAsking = () => {
    setAsking(undefined);
  };
  return { screen, status, setStatus, asking, open, askToOpen, chooseHalf, cancelAsking };
}
