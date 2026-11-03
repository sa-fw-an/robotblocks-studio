import type { Project } from '@rbs/plugin-api';
import { a4OfSetting, startOf } from './music-settings';
import { drumPart, pitchedPart } from './parts';
import type { NameOf, PartFrame } from './parts';
import type { PlayedNote, PlayedThread } from './played-notes';
import type { HeardNote, HeardScore } from './services';

// The Live score draws no markings, so a heard note has none.
function playedNoteOf(heard: HeardNote): PlayedNote {
  const { pitches, drums, change } = heard;
  return {
    pitches: pitches.map(({ text, hz, isHeld }) => ({ text, hz, isHeld: isHeld === true })),
    drums: drums.map(({ instrument }) => instrument),
    start: heard.start,
    value: heard.value,
    isAccented: false,
    ...(change === undefined ? {} : { change }),
    source: {
      at: heard.at,
      seconds: heard.seconds,
      block: heard.block,
      pitchBlocks: pitches.map(({ block }) => block),
      drumBlocks: drums.map(({ block }) => block),
    },
  };
}

// The Live score counts bars from the first note, as music's bar lines do, so it has no pickup.
/** Writes the notes one thread played as the Live score shows them: each part as `readScore` writes it, every written note keeping its time and blocks. */
export function writeHeard(
  project: Project,
  notes: readonly HeardNote[],
  nameOf: NameOf,
): HeardScore {
  const played = notes.map(playedNoteOf);
  const thread: PlayedThread = { thread: 1, stack: '', name: '', notes: played };
  const start = startOf(project, played);
  const frame: PartFrame = { name: '', start, a4: a4OfSetting(project), pickup: undefined, nameOf };
  const parts = {
    pitch: pitchedPart(thread, frame),
    kit: drumPart(thread, frame, 'kit'),
    line: drumPart(thread, frame, 'line'),
  };
  return { ...parts, tempo: start.tempo };
}
