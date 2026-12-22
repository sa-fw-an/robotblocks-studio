import type { HeadlessRender, Project } from '@rbs/plugin-api';
import type { StartingMusic } from '../music/services';
import { findLyrics } from './lyrics';
import { startOf } from './music-settings';
import { drumPart, pitchedPart } from './parts';
import type { NameOf, PartFrame } from './parts';
import { pickupOfStack } from './pickup';
import { readPlayedThreads } from './played-notes';
import { roundedLines } from './rounded-pitches';
import type { Score } from './services';

/** The words a score needs: `nameOf` names the drums; `roundedLine` words each pitch between two keys. */
export type ScoreWords = { nameOf: NameOf; roundedLine: string };

/** Reads a render, or what a live run sent, as a score: a part for each thread's pitches, its drum kit and its percussion line, in the order threads started. `music` is where each part starts. */
export function readScore(
  project: Project,
  render: Pick<HeadlessRender, 'bookings' | 'messages'>,
  music: StartingMusic,
  { nameOf, roundedLine }: ScoreWords,
): Score {
  const { a4 } = music;
  const playedThreads = readPlayedThreads(render, findLyrics(project)).map((thread) => ({
    thread,
    start: startOf(music, thread.notes),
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
    tempo: playedThreads[0]?.start.tempo ?? music.tempo,
    parts,
    rounded: roundedLines(playedThreads, a4, roundedLine),
  };
}
