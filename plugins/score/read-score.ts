import type { HeadlessRender, Project } from '@rbs/plugin-api';
import type { StartingMusic } from '../music/services';
import { placeLateStarts } from './late-start';
import { startOf } from './music-settings';
import { drumPart, pitchedPart } from './parts';
import type { PartFrame } from './parts';
import { pickupIn, pickupOfStack } from './pickup';
import { readPlayedThreads } from './played-notes';
import { roundedLines } from './rounded-pitches';
import type { WriteDrum } from './score-drum';
import type { Score, ScoreBars } from './services';
import { barPlanOf, haveSameBars } from './shared-bars';

/** How a score is written: `writeDrum` writes the drums, `roundedLine` words each pitch between two keys, and `bars` says whose bars each part is in, its own when left out. */
export type ScoreWriting = { writeDrum: WriteDrum; roundedLine: string; bars?: ScoreBars };

/** Reads a render, or what a live run sent, as a score: a part for each thread's pitches, its drum kit and its percussion line, in the order threads started. `music` is where each part starts. With `shared` bars, every part has the first thread's bars when they differ. */
export function readScore(
  project: Project,
  render: Pick<HeadlessRender, 'bookings' | 'messages'>,
  music: StartingMusic,
  { writeDrum, roundedLine, bars }: ScoreWriting,
): Score {
  const { a4 } = music;
  const threads = placeLateStarts(readPlayedThreads(render, project));
  const playedThreads = threads.map((thread) => ({ thread, start: startOf(music, thread.notes) }));
  const [first] = threads;
  const framed = playedThreads.map(({ thread, start }) => {
    // A late stack rests from the first one's start, so it shares that one's short first bar.
    const barsOf = first !== undefined && thread.startedAt > first.startedAt ? first : thread;
    const pickup = pickupIn(start.meter, pickupOfStack(project, barsOf.stack));
    const frame: PartFrame = { name: thread.name, start, a4, pickup, writeDrum };
    return { thread, frame, plan: barPlanOf(thread.notes, start.meter, pickup) };
  });
  const plans = framed.map(({ plan }) => plan);
  const shared = bars === 'shared' && !haveSameBars(plans) ? plans[0] : undefined;
  const parts = framed.flatMap(({ thread, frame: own }) => {
    const frame = shared === undefined ? own : { ...own, bars: shared };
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
    tempo: playedThreads[0]?.start.tempo ?? music.tempo,
    parts,
    rounded: roundedLines(playedThreads, a4, roundedLine),
  };
}
