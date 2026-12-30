import { useEffect, useState } from 'react';
import { isUntouchedProject } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { Lesson } from '../lesson';
import { findLesson } from '../lessons';
import { findMissingPlugins, openLesson } from '../open-lesson';
import type { Half } from './screen-tabs';
import type { Status } from './status';

/** What the tool shows: the list of lessons, one lesson, or the journal. */
export type Screen = { kind: 'list' } | { kind: 'lesson'; number: number } | { kind: 'journal' };

const QUIET: Status = { words: '', isProblem: false };

function needsPlugins(api: PluginApi, missingPlugins: string[]): Status {
  const titles = missingPlugins.map((plugin) => api.text.pluginTitle(plugin)).join(', ');
  const words = api.text.find('lesson.needsPlugins').replace('{plugins}', titles);
  return { words, isProblem: true, missingPlugins };
}

// With no room to keep the old project first, the lesson doesn't open.
async function loadLesson(api: PluginApi, lesson: Lesson): Promise<Status> {
  try {
    await openLesson(api, lesson);
    return { words: api.text.find('lesson.loaded'), isProblem: false };
  } catch {
    return { words: api.text.find('lesson.openFailed'), isProblem: true };
  }
}

/** Which screen shows, the status line, and opening lessons: asking first when the workspace has blocks. */
export function useLessonOpening(api: PluginApi) {
  const [screen, setScreen] = useState<Screen>({ kind: 'list' });
  const [status, setStatus] = useState<Status>(QUIET);
  const [asking, setAsking] = useState<Lesson | undefined>(undefined);
  const open = (lesson: Lesson) => {
    setAsking(undefined);
    setScreen({ kind: 'lesson', number: lesson.number });
    const missingPlugins = findMissingPlugins(api, lesson.starter);
    if (missingPlugins.length > 0) {
      setStatus(needsPlugins(api, missingPlugins));
      return;
    }
    setStatus(QUIET);
    void loadLesson(api, lesson).then(setStatus);
  };
  // Opening a lesson replaces the workspace, so it asks first unless there is nothing of the user's in it.
  const askToOpen = (lesson: Lesson) => {
    const project = api.program.read();
    // With a plugin missing nothing is replaced yet, so there is nothing to ask.
    if (findMissingPlugins(api, lesson.starter).length > 0) {
      open(lesson);
      return;
    }
    if (project.stacks.length === 0 || isUntouchedProject(project)) open(lesson);
    else setAsking(lesson);
  };
  // The tool gets a new api when the plugins change. The lesson that waited for them opens then.
  useEffect(() => {
    if (status.missingPlugins === undefined || screen.kind !== 'lesson') return;
    const lesson = findLesson(screen.number);
    if (lesson === undefined || findMissingPlugins(api, lesson.starter).length > 0) return;
    setStatus(QUIET);
    askToOpen(lesson);
    // Only new plugins open it, not a new screen or status.
  }, [api]);
  const chooseHalf = (half: Half) => {
    setStatus(QUIET);
    setScreen(half === 'journal' ? { kind: 'journal' } : { kind: 'list' });
  };
  const cancelAsking = () => {
    setAsking(undefined);
  };
  return { screen, status, setStatus, asking, open, askToOpen, chooseHalf, cancelAsking };
}
