import type { HeadlessRender, Project } from '@rbs/plugin-api';
import { a4OfSetting, startOf, tempoOfSetting } from './music-settings';
import { drumPart, pitchedPart } from './parts';
import type { NameOf, PartFrame } from './parts';
import { pickupOfStack } from './pickup';
import { readPlayedThreads } from './played-notes';
import { roundedLines } from './rounded-pitches';
import type { Score } from './services';

/** Reads a render as a score: a part for each thread's pitches, its drum kit and its percussion line, in the order threads started. `nameOf` names the drums; `roundedLine` words each pitch between two keys. */
export function readScore(
  project: Project,
  render: HeadlessRender,
  nameOf: NameOf,
  roundedLine: string,
): Score {
  const a4 = a4OfSetting(project);
  const playedThreads = readPlayedThreads(render).map((thread) => ({
    thread,
    start: startOf(project, thread.notes),
  }));
  const parts = playedThreads.flatMap(({ thread, start }) => {
    const pickup = pickupOfStack(project, thread.stack);
    const frame: PartFrame = { name: thread.name, start, a4, pickup, nameOf };
    const threadParts = [
      pitchedPart(thread, frame),
      drumPart(thread, frame, 'kit'),
      drumPart(thread, frame, 'line'),
    ];
    return threadParts.filter((part) => part !== undefined);
  });
  // The score's tempo is the one its first part starts at, written once at the top.
  return {
    title: project.title,
    tempo: playedThreads[0]?.start.tempo ?? tempoOfSetting(project),
    parts,
    rounded: roundedLines(playedThreads, a4, roundedLine),
  };
}
