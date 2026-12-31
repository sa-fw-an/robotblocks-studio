import { memo } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicSettingsService } from '../../music/services';
import type { HeardScore, ScoreService } from '../../score/services';
import { barStarts } from '../bars';
import { changeRoom, clearSigns } from '../change-room';
import type { BarLine } from '../bars';
import { heardNotes } from '../heard-notes';
import { instrumentChanges, instrumentName } from '../instrument-names';
import type { LiveScore, LiveThread } from '../live-score';
import { findLoopBrackets } from '../loop-brackets';
import type { Labels } from '../note-labels';
import { planPathStrip } from '../path-strip-plan';
import { planPianoRoll } from '../piano-roll-plan';
import { planTurtleClef } from '../turtle-clef-plan';
import { planWrittenNotes } from '../written-notes';
import { planWrittenStaff } from '../written-staff-plan';
import type { WrittenStaffPlan } from '../written-staff-plan';
import { LoopBrackets } from './loop-brackets';
import { PathStrip } from './path-strip';
import { PianoKeys } from './piano-keys';
import { PianoRoll } from './piano-roll';
import { TurtleClef, TurtleClefSign } from './turtle-clef';
import { ClefSign, PercussionSign, StaffRow } from './staff-name';
import { keyPlaces } from './staff-signatures';
import { WrittenStaff } from './written-staff';
import type { InstrumentMark } from './written-staff';

/** One staff of a thread: its kind, the sign in its name cell, and its drawing along the timeline. */
type Staff = { kind: string; sign: ReactNode; drawing: ReactNode };

type StaffParts = {
  api: PluginApi;
  thread: LiveThread;
  written: HeardScore;
  bars: BarLine[];
  // The pitch staff, when it is written as notes and not as a piano roll.
  pitchPlan?: WrittenStaffPlan;
  width: number;
  labels: Labels;
};

// A thread is named by its Start block, or "turtle 2" when that has no name.
export function threadName(api: PluginApi, thread: LiveThread): string {
  if (thread.name !== '') return thread.name;
  return api.text.find('turtleNumber').replace('{number}', String(thread.id));
}

function writtenDrawing(
  parts: StaffParts,
  plan: WrittenStaffPlan,
  hasTempo: boolean,
  instrumentMarks: InstrumentMark[] = [],
) {
  const { bars, width, labels } = parts;
  return (
    <WrittenStaff
      plan={plan}
      barLines={bars}
      width={width}
      labels={labels}
      hasTempo={hasTempo}
      instrumentMarks={instrumentMarks}
    />
  );
}

// The first instrument names the staff; each later one is written above it, like "to Flute".
function instrumentWords(parts: StaffParts): { first?: string; marks: InstrumentMark[] } {
  const { api, labels } = parts;
  const [first, ...later] = instrumentChanges(parts.thread.notes);
  const marks = later.map(({ at, instrument }) => {
    const name = instrumentName(api, instrument);
    return { at, words: labels.words('instrumentChange').replace('{instrument}', name) };
  });
  return first === undefined ? { marks } : { first: instrumentName(api, first.instrument), marks };
}

// One switch turns every pitch staff into a piano roll.
function pitchStaff(parts: StaffParts): Staff | undefined {
  const { api, thread, written, bars, pitchPlan: plan, width, labels } = parts;
  if (written.pitch === undefined) return undefined;
  if (plan !== undefined) {
    const { first, marks } = instrumentWords(parts);
    return {
      kind: 'pitch',
      sign: (
        <ClefSign
          clef={plan.clef}
          range={plan.range}
          keys={keyPlaces(plan, bars)}
          instrument={first}
        />
      ),
      drawing: writtenDrawing(parts, plan, true, marks),
    };
  }
  const { a4 } = api.services.get<MusicSettingsService>('music.settings').startingMusic();
  const roll = planPianoRoll(thread.notes, a4);
  if (roll === undefined) return undefined;
  return {
    kind: 'roll',
    sign: <PianoKeys api={api} roll={roll} />,
    drawing: (
      <PianoRoll thread={thread.id} roll={roll} barLines={bars} width={width} labels={labels} />
    ),
  };
}

// Sounds outside the drum kit go on a one-line staff under it, each named.
function percussionLine(parts: StaffParts, hasTempo: boolean): Staff | undefined {
  if (parts.written.line === undefined) return undefined;
  const plan = planWrittenStaff(parts.written.line, 'line', parts.written.tempo);
  return {
    kind: 'line',
    sign: <PercussionSign clef="line" range={plan.range} />,
    drawing: writtenDrawing(parts, plan, hasTempo),
  };
}

// A thread's staves, top to bottom; a staff shows only once something lands on it.
function threadStaves(parts: StaffParts): Staff[] {
  const { thread, bars, width, labels } = parts;
  const staves: Staff[] = [];
  const brackets = findLoopBrackets(thread);
  if (brackets.length > 0) {
    staves.push({
      kind: 'loops',
      sign: null,
      drawing: <LoopBrackets brackets={brackets} width={width} labels={labels} />,
    });
  }
  const pitch = pitchStaff(parts);
  if (pitch !== undefined) staves.push(pitch);
  if (parts.written.kit !== undefined) {
    const plan = planWrittenStaff(parts.written.kit, 'drum', parts.written.tempo);
    staves.push({
      kind: 'drum',
      sign: <PercussionSign clef="treble" range={plan.range} />,
      drawing: writtenDrawing(parts, plan, pitch === undefined),
    });
  }
  const line = percussionLine(parts, pitch === undefined && parts.written.kit === undefined);
  if (line !== undefined) staves.push(line);
  const moves = planTurtleClef(thread.moves);
  if (moves.length > 0) {
    // The path strip takes only the bars after the first, each of which has a line.
    const squares = planPathStrip(thread.moves, thread.notes[0]?.bar ?? 1, bars.slice(1));
    staves.push({
      kind: 'path',
      sign: null,
      drawing: <PathStrip squares={squares} width={width} />,
    });
    staves.push({
      kind: 'turtle',
      sign: <TurtleClefSign words={labels.words} moves={thread.moves} />,
      drawing: <TurtleClef moves={moves} width={width} labels={labels} />,
    });
  }
  return staves;
}

type ThreadRowsProps = { api: PluginApi; thread: LiveThread; width: number; isPianoRoll: boolean };

const NOTHING_WRITTEN: HeardScore = { tempo: 0 };

// The score plugin writes the notes by the exporters' rules; its bars are the bar lines.
export function writeThread(
  api: PluginApi,
  thread: LiveThread,
): { written: HeardScore; bars: BarLine[] } {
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

// The thread's name shows once, on its top staff.
function ThreadRows({ api, thread, width, isPianoRoll }: ThreadRowsProps) {
  const name = threadName(api, thread);
  const labels = { words: (key: string) => api.text.find(key), threadName: name };
  const { written, bars } = writeThread(api, thread);
  const { pitch, tempo } = written;
  const hasPlan = pitch !== undefined && !isPianoRoll;
  const pitchPlan = hasPlan ? planWrittenStaff(pitch, 'pitch', tempo) : undefined;
  const clearBars = clearSigns(bars, pitchPlan?.notes ?? []);
  const parts = { api, thread, written, bars: clearBars, pitchPlan, width, labels };
  return threadStaves(parts).map((staff, index) => (
    <StaffRow
      key={staff.kind}
      thread={thread.id}
      name={index === 0 ? name : ''}
      kind={staff.kind}
      sign={staff.sign}
    >
      {staff.drawing}
    </StaffRow>
  ));
}

type ScoreRowsProps = {
  api: PluginApi;
  score: LiveScore;
  changes: number;
  width: number;
  isPianoRoll: boolean;
};

// The score changes in place, so its count of changes tells memo when to draw it again.
function ScoreRowsDrawing({ api, score, width, isPianoRoll }: ScoreRowsProps) {
  return score.threads.map((thread) => (
    <ThreadRows key={thread.id} api={api} thread={thread} width={width} isPianoRoll={isPianoRoll} />
  ));
}

/** Every thread's staves, drawn again only when the score changes, not on every playhead frame. */
export const ScoreRows = memo(ScoreRowsDrawing);
