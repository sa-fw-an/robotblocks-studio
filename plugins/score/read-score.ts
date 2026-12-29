import type { HeadlessRender, Project } from '@rbs/plugin-api';
import type { StartingMusic } from '../music/services';
import { placeLateStarts } from './late-start';
import { findLyrics } from './lyrics';
import { startOf } from './music-settings';
import { drumPart, pitchedPart } from './parts';
import type { PartFrame } from './parts';
import { pickupOfStack } from './pickup';
import { readPlayedThreads } from './played-notes';
import { roundedLines } from './rounded-pitches';
import type { WriteDrum } from './score-drum';
import type { Score } from './services';

/** What a score asks other plugins and the language for: `writeDrum` writes the drums; `roundedLine` words each pitch between two keys. */
export type ScoreWords = { writeDrum: WriteDrum; roundedLine: string };

/** Reads a render, or what a live run sent, as a score: a part for each thread's pitches, its drum kit and its percussion line, in the order threads started. `music` is where each part starts. */
export function readScore(
  project: Project,
  render: Pick<HeadlessRender, 'bookings' | 'messages'>,
  music: StartingMusic,
  { writeDrum, roundedLine }: ScoreWords,
): Score {
  const { a4 } = music;
  const threads = placeLateStarts(readPlayedThreads(render, findLyrics(project)));
  const playedThreads = threads.map((thread) => ({ thread, start: startOf(music, thread.notes) }));
  const [first] = threads;
  const parts = playedThreads.flatMap(({ thread, start }) => {
    // A late stack rests from the first one's start, so it shares that one's short first bar.
    const barsOf = first !== undefined && thread.startedAt > first.startedAt ? first : thread;
    const pickup = pickupOfStack(project, barsOf.stack);
    const frame: PartFrame = { name: thread.name, start, a4, pickup, writeDrum };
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
