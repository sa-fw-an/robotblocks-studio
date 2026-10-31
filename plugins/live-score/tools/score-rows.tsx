import { memo } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { barLines } from '../bars';
import type { LiveScore, LiveThread } from '../live-score';
import { planPitchStaff } from '../pitch-staff-plan';
import { PitchStaff } from './pitch-staff';
import { ClefSign, StaffRow } from './staff-name';

// A thread is named by its Start block, or "turtle 2" when that has no name.
function threadName(api: PluginApi, thread: LiveThread): string {
  if (thread.name !== '') return thread.name;
  return api.text.find('turtleNumber').replace('{number}', String(thread.id));
}

type ThreadRowsProps = { api: PluginApi; thread: LiveThread; width: number };

// A thread's staves, top to bottom; a staff shows only once something lands on it (11 §6.4).
function ThreadRows({ api, thread, width }: ThreadRowsProps) {
  const plan = planPitchStaff(thread.notes);
  if (plan === undefined) return null;
  return (
    <StaffRow
      name={threadName(api, thread)}
      kind="pitch"
      sign={<ClefSign clef={plan.clef} range={plan.range} />}
    >
      <PitchStaff plan={plan} barLines={barLines(thread.notes)} width={width} />
    </StaffRow>
  );
}

type ScoreRowsProps = { api: PluginApi; score: LiveScore; changes: number; width: number };

// The score changes in place, so its count of changes tells memo when to draw it again.
function ScoreRowsDrawing({ api, score, width }: ScoreRowsProps) {
  return score.threads.map((thread) => (
    <ThreadRows key={thread.id} api={api} thread={thread} width={width} />
  ));
}

/** Every thread's staves, drawn again only when the score changes, not on every playhead frame. */
export const ScoreRows = memo(ScoreRowsDrawing);
