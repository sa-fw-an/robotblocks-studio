import type { PluginApi } from '@rbs/plugin-api';
import type { HeardScore, ScoreService } from '../score/services';
import { grandStaffRooms, staffRooms } from './bar-room';
import { barStarts } from './bars';
import type { BarLine } from './bars';
import { changeRoom, clearSigns } from './change-room';
import { planCondensedScore } from './condensed-score';
import type { CondensedGrandStaff, CondensedScore } from './condensed-score';
import { heardNotes } from './heard-notes';
import type { LiveScore, LiveThread } from './live-score';
import { makeTimeline } from './timeline';
import type { NeededRoom, Timeline } from './timeline';
import { planWrittenNotes } from './written-notes';
import { planWrittenStaff } from './written-staff-plan';
import type { WrittenStaffPlan } from './written-staff-plan';

/** A thread's music written and planned: its bar lines, and each staff that something lands on. `pitch` is missing in the piano roll and in Condensed. */
export type ThreadLayout = {
  thread: LiveThread;
  written: HeardScore;
  bars: BarLine[];
  pitch?: WrittenStaffPlan;
  kit?: WrittenStaffPlan;
  line?: WrittenStaffPlan;
};

/** Every pitched part on one grand staff, with the thread its bar lines and key come from. */
export type GrandLayout = { grand: CondensedGrandStaff; bars: BarLine[]; thread: LiveThread };

/** The whole score planned, and the one timeline all its staves are drawn along. */
export type ScoreLayout = {
  threads: ThreadLayout[];
  // Only in Condensed.
  condensed?: CondensedScore;
  grand?: GrandLayout;
  timeline: Timeline;
};

const NOTHING_WRITTEN: HeardScore = { tempo: 0 };

// The score plugin writes the notes by the exporters' rules; its bars are the bar lines.
function writeThread(api: PluginApi, thread: LiveThread): { written: HeardScore; bars: BarLine[] } {
  if (thread.notes.length === 0) return { written: NOTHING_WRITTEN, bars: [] };
  const score = api.services.get<ScoreService>('score');
  const written = score.writeHeard(heardNotes(thread.notes), thread.pickup);
  const part = written.pitch ?? written.kit ?? written.line;
  const notes = part === undefined ? [] : planWrittenNotes(part);
  // Every staff of a thread shares its bar lines, so each leaves the room the pitch staff's key needs.
  const hasKey = part === written.pitch;
  const barNotes = notes.map((note, index) => {
    return { start: note.at, bar: note.bar, room: changeRoom(notes, index, hasKey) };
  });
  return { written, bars: barStarts(barNotes) };
}

function layOutThread(api: PluginApi, thread: LiveThread, hasPitchStaff: boolean): ThreadLayout {
  const { written, bars } = writeThread(api, thread);
  const { pitch, kit, line, tempo } = written;
  const pitchPlan =
    hasPitchStaff && pitch !== undefined ? planWrittenStaff(pitch, 'pitch', tempo) : undefined;
  return {
    thread,
    written,
    bars: clearSigns(bars, pitchPlan?.notes ?? []),
    pitch: pitchPlan,
    kit: kit && planWrittenStaff(kit, 'drum', tempo),
    line: line && planWrittenStaff(line, 'line', tempo),
  };
}

function threadRooms({ pitch, kit, line, bars }: ThreadLayout): NeededRoom[] {
  return [pitch, kit, line].flatMap((plan) => (plan === undefined ? [] : staffRooms(plan, bars)));
}

// The grand staff takes its bar lines from the first part, as it takes its key and meter.
function layOutGrand(
  condensed: CondensedScore | undefined,
  threads: readonly ThreadLayout[],
): GrandLayout | undefined {
  const grand = condensed?.isAvailable === true ? condensed.grand : undefined;
  const first = threads.find(({ written }) => written.pitch !== undefined);
  if (grand === undefined || first === undefined) return undefined;
  const notes = grand.voices.flatMap((voice) => voice.notes);
  return { grand, bars: clearSigns(first.bars, notes), thread: first.thread };
}

/** Plans every thread's staves, or in Condensed the one grand staff and the drums, and spaces them along one timeline. */
export function layOutScore(
  api: PluginApi,
  score: LiveScore,
  view: { isPianoRoll: boolean; isCondensed: boolean },
): ScoreLayout {
  const hasPitchStaff = !view.isPianoRoll && !view.isCondensed;
  const threads = score.threads.map((thread) => layOutThread(api, thread, hasPitchStaff));
  const inputs = threads.map(({ thread, written }) => ({ thread: thread.id, written }));
  const condensed = view.isCondensed ? planCondensedScore(inputs) : undefined;
  const grand = layOutGrand(condensed, threads);
  const rooms = threads.flatMap(threadRooms);
  if (grand !== undefined) rooms.push(...grandStaffRooms(grand.grand, grand.bars));
  return { threads, condensed, grand, timeline: makeTimeline(rooms) };
}
