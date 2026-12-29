import type { Fraction } from '@rbs/plugin-api';
import type { StartingMusic } from '../music/services';
import { startOf } from './music-settings';
import { drumPart, pitchedPart } from './parts';
import type { PartFrame } from './parts';
import { notesWithLength } from './played-notes';
import type { PlayedNote, PlayedThread } from './played-notes';
import type { WriteDrum } from './score-drum';
import type { HeardNote, HeardScore } from './services';

// The Live score draws no markings, so a heard note has none.
function playedNoteOf(heard: HeardNote): PlayedNote {
  const { pitches, drums, change } = heard;
  return {
    pitches: pitches.map(({ text, hz, isHeld }) => ({ text, hz, isHeld: isHeld === true })),
    drums: drums.map(({ instrument }) => instrument),
    start: heard.start,
    value: heard.value,
    at: heard.at,
    seconds: heard.seconds,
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

/** Writes the notes one thread played as the Live score shows them: each part as `readScore` writes it, with its stack's pickup, every written note keeping its time and blocks. */
export function writeHeard(
  music: StartingMusic,
  notes: readonly HeardNote[],
  pickup: Fraction | undefined,
  writeDrum: WriteDrum,
): HeardScore {
  const played = notesWithLength(notes.map(playedNoteOf));
  const thread: PlayedThread = { thread: 1, stack: '', name: '', startedAt: 0, notes: played };
  const start = startOf(music, played);
  const frame: PartFrame = { name: '', start, a4: music.a4, pickup, writeDrum };
  const parts = {
    pitch: pitchedPart(thread, frame),
    kit: drumPart(thread, frame, 'kit'),
    line: drumPart(thread, frame, 'line'),
  };
  return { ...parts, tempo: start.tempo };
}
