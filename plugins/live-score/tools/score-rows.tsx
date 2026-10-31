import { memo } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { ScoreService } from '../../score/services';
import { barLines, barStarts } from '../bars';
import type { BarLine } from '../bars';
import { planDrumStaff } from '../drum-staff-plan';
import type { LiveScore, LiveThread } from '../live-score';
import { findLoopBrackets } from '../loop-brackets';
import type { Labels } from '../note-labels';
import { planPathStrip } from '../path-strip-plan';
import { planPianoRoll } from '../piano-roll-plan';
import { planPitchStaff } from '../pitch-staff-plan';
import type { PitchStaffPlan } from '../pitch-staff-plan';
import { planTurtleClef } from '../turtle-clef-plan';
import { DrumStaff } from './drum-staff';
import { LoopBrackets } from './loop-brackets';
import { PathStrip } from './path-strip';
import { PianoKeys } from './piano-keys';
import { PianoRoll } from './piano-roll';
import { PitchStaff } from './pitch-staff';
import { TurtleClef, TurtleClefSign } from './turtle-clef';
import { ClefSign, PercussionSign, StaffRow } from './staff-name';

/** One staff of a thread: its kind, the sign in its name cell, and its drawing along the timeline. */
type Staff = { kind: string; sign: ReactNode; drawing: ReactNode };

type StaffParts = {
  api: PluginApi;
  thread: LiveThread;
  bars: BarLine[];
  width: number;
  labels: Labels;
};

// A thread is named by its Start block, or "turtle 2" when that has no name.
function threadName(api: PluginApi, thread: LiveThread): string {
  if (thread.name !== '') return thread.name;
  return api.text.find('turtleNumber').replace('{number}', String(thread.id));
}

// One switch turns every pitch staff into a piano roll (11 §6.4).
function pitchStaff(parts: StaffParts, plan: PitchStaffPlan, isPianoRoll: boolean): Staff {
  const { api, thread, bars, width, labels } = parts;
  if (!isPianoRoll) {
    return {
      kind: 'pitch',
      sign: <ClefSign clef={plan.clef} range={plan.range} />,
      drawing: <PitchStaff plan={plan} barLines={bars} width={width} labels={labels} />,
    };
  }
  const roll = planPianoRoll(plan);
  return {
    kind: 'roll',
    sign: <PianoKeys api={api} roll={roll} />,
    drawing: (
      <PianoRoll thread={thread.id} roll={roll} barLines={bars} width={width} labels={labels} />
    ),
  };
}

// A thread's staves, top to bottom; a staff shows only once something lands on it (11 §6.4).
function threadStaves(parts: StaffParts, isPianoRoll: boolean): Staff[] {
  const { api, thread, bars, width, labels } = parts;
  const staves: Staff[] = [];
  const brackets = findLoopBrackets(api.program.read(), thread);
  if (brackets.length > 0) {
    staves.push({
      kind: 'loops',
      sign: null,
      drawing: <LoopBrackets brackets={brackets} width={width} labels={labels} />,
    });
  }
  const pitchPlan = planPitchStaff(thread.notes);
  if (pitchPlan !== undefined) staves.push(pitchStaff(parts, pitchPlan, isPianoRoll));
  const score = api.services.get<ScoreService>('score');
  const drumPlan = planDrumStaff(thread.notes, (drum) => score.placeDrum(drum));
  if (drumPlan !== undefined) {
    staves.push({
      kind: 'drum',
      sign: <PercussionSign range={drumPlan.range} />,
      drawing: <DrumStaff plan={drumPlan} barLines={bars} width={width} labels={labels} />,
    });
  }
  const moves = planTurtleClef(thread.moves);
  if (moves.length > 0) {
    const squares = planPathStrip(thread.moves, thread.notes[0]?.bar ?? 1, barLines(thread.notes));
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

// The thread's name shows once, on its top staff.
function ThreadRows({ api, thread, width, isPianoRoll }: ThreadRowsProps) {
  const name = threadName(api, thread);
  const labels = { words: (key: string) => api.text.find(key), threadName: name };
  const parts = { api, thread, bars: barStarts(thread.notes), width, labels };
  return threadStaves(parts, isPianoRoll).map((staff, index) => (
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
