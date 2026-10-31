import { memo } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { barLines } from '../bars';
import type { BarLine } from '../bars';
import type { LiveScore, LiveThread } from '../live-score';
import { planPianoRoll } from '../piano-roll-plan';
import { planPitchStaff } from '../pitch-staff-plan';
import type { PitchStaffPlan } from '../pitch-staff-plan';
import { PianoKeys } from './piano-keys';
import { PianoRoll } from './piano-roll';
import { PitchStaff } from './pitch-staff';
import { ClefSign, StaffRow } from './staff-name';

// A thread is named by its Start block, or "turtle 2" when that has no name.
function threadName(api: PluginApi, thread: LiveThread): string {
  if (thread.name !== '') return thread.name;
  return api.text.find('turtleNumber').replace('{number}', String(thread.id));
}

type PitchRowProps = {
  api: PluginApi;
  name: string;
  plan: PitchStaffPlan;
  bars: BarLine[];
  width: number;
  isPianoRoll: boolean;
};

// One switch turns every pitch staff into a piano roll (11 §6.4).
function PitchRow({ api, name, plan, bars, width, isPianoRoll }: PitchRowProps) {
  if (!isPianoRoll) {
    return (
      <StaffRow name={name} kind="pitch" sign={<ClefSign clef={plan.clef} range={plan.range} />}>
        <PitchStaff plan={plan} barLines={bars} width={width} />
      </StaffRow>
    );
  }
  const roll = planPianoRoll(plan);
  const words = (key: string) => api.text.find(key);
  return (
    <StaffRow name={name} kind="roll" sign={<PianoKeys api={api} roll={roll} />}>
      <PianoRoll roll={roll} barLines={bars} width={width} words={words} />
    </StaffRow>
  );
}

type ThreadRowsProps = { api: PluginApi; thread: LiveThread; width: number; isPianoRoll: boolean };

// A thread's staves, top to bottom; a staff shows only once something lands on it (11 §6.4).
function ThreadRows({ api, thread, width, isPianoRoll }: ThreadRowsProps) {
  const plan = planPitchStaff(thread.notes);
  if (plan === undefined) return null;
  return (
    <PitchRow
      api={api}
      name={threadName(api, thread)}
      plan={plan}
      bars={barLines(thread.notes)}
      width={width}
      isPianoRoll={isPianoRoll}
    />
  );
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
