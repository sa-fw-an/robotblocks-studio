import type { HeadlessRender, Project } from '@rbs/plugin-api';
import { a4OfSetting, startOf, tempoOfSetting } from './music-settings';
import { drumPart, pitchedPart } from './parts';
import type { NameOf, PartFrame } from './parts';
import { pickupOfStack } from './pickup';
import { readPlayedThreads } from './played-notes';
import type { Score } from './services';

/** Reads a render as a score: a part for each thread's pitches, its drum kit and its percussion line, in the order threads started. `nameOf` names the drums. */
export function readScore(project: Project, render: HeadlessRender, nameOf: NameOf): Score {
  const a4 = a4OfSetting(project);
  const threads = readPlayedThreads(render);
  const starts = threads.map((thread) => startOf(project, thread.notes));
  const parts = threads.flatMap((thread, index) => {
    const start = starts[index] ?? startOf(project, thread.notes);
    const pickup = pickupOfStack(project, thread.stack);
    const frame: PartFrame = { name: thread.name, start, a4, pickup, nameOf };
    const parts = [pitchedPart(thread, frame), drumPart(thread, frame, 'kit')];
    return [...parts, drumPart(thread, frame, 'line')].filter((part) => part !== undefined);
  });
  // The score's tempo is the one its first part starts at, written once at the top.
  return { title: project.title, tempo: starts[0]?.tempo ?? tempoOfSetting(project), parts };
}
