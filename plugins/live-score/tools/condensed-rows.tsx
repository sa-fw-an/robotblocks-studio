import { memo } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { HeardScore, ScoreService } from '../../score/services';
import type { BarLine } from '../bars';
import { planCondensedScore } from '../condensed-score';
import type { CondensedGrandStaff } from '../condensed-score';
import type { LiveScore, LiveThread } from '../live-score';
import type { Labels } from '../note-labels';
import { planWrittenStaff } from '../written-staff-plan';
import { CondensedStaff } from './condensed-staff';
import { EmptyScore } from './empty-score';
import { threadName, writeThread } from './score-rows';
import { ClefSign, PercussionSign, StaffRow } from './staff-name';
import { keyPlaces } from './staff-signatures';
import { WrittenStaff } from './written-staff';

/** A thread with its written music and bar lines. */
type WrittenThread = { thread: LiveThread; written: HeardScore; bars: BarLine[] };

type GrandRowProps = {
  api: PluginApi;
  grand: CondensedGrandStaff;
  first: WrittenThread;
  width: number;
  labelsOf: (thread: number) => Labels;
};

// The grand staff takes its bar lines from the first part, as it takes its key and meter.
function GrandRow({ api, grand, first, width, labelsOf }: GrandRowProps) {
  const name = api.text.find('condensed.name');
  const { meterNumbers } = api.services.get<ScoreService>('score');
  const labels = { words: (key: string) => api.text.find(key), threadName: name, meterNumbers };
  // The key comes from the first part, as the grand staff's signatures do.
  const keyPlan = { ...grand.plan, notes: grand.firstNotes };
  return (
    <StaffRow
      thread={first.thread.id}
      name={name}
      kind="pitch"
      sign={
        <ClefSign clef="grand" range={grand.plan.range} keys={keyPlaces(keyPlan, first.bars)} />
      }
    >
      <CondensedStaff
        grand={grand}
        barLines={first.bars}
        width={width}
        labels={labels}
        labelsOf={labelsOf}
      />
    </StaffRow>
  );
}

// A thread's drum kit and percussion line keep their own staves, as in Separate parts.
function DrumRows({ each, width, labels }: { each: WrittenThread; width: number; labels: Labels }) {
  const { thread, written, bars } = each;
  const staves = [
    { kind: 'drum' as const, part: written.kit, clef: 'treble' as const },
    { kind: 'line' as const, part: written.line, clef: 'line' as const },
  ];
  const shown = staves.flatMap(({ kind, part, clef }) =>
    part === undefined ? [] : [{ kind, part, clef }],
  );
  return shown.map(({ kind, part, clef }, index) => {
    const plan = planWrittenStaff(part, kind, written.tempo);
    return (
      <StaffRow
        key={kind}
        thread={thread.id}
        name={index === 0 ? labels.threadName : ''}
        kind={kind}
        sign={<PercussionSign clef={clef} range={plan.range} />}
      >
        <WrittenStaff plan={plan} barLines={bars} width={width} labels={labels} hasTempo={false} />
      </StaffRow>
    );
  });
}

type CondensedRowsProps = { api: PluginApi; score: LiveScore; changes: number; width: number };

// The score changes in place, so its count of changes tells memo when to draw it again.
function CondensedRowsDrawing({ api, score, width }: CondensedRowsProps) {
  const threads = score.threads.map((thread) => ({ thread, ...writeThread(api, thread) }));
  const condensed = planCondensedScore(
    threads.map(({ thread, written }) => ({ thread: thread.id, written })),
  );
  if (!condensed.isAvailable) {
    return <EmptyScore words={api.text.find('condensed.unavailable')} />;
  }
  const words = (key: string) => api.text.find(key);
  const { meterNumbers } = api.services.get<ScoreService>('score');
  const labelsOf = (id: number) => {
    const found = threads.find(({ thread }) => thread.id === id)?.thread;
    return { words, threadName: found === undefined ? '' : threadName(api, found), meterNumbers };
  };
  const first = threads.find(({ written }) => written.pitch !== undefined);
  const drummers = threads.filter(({ thread }) =>
    condensed.drumThreads.some((drummer) => drummer.thread === thread.id),
  );
  return (
    <>
      {condensed.grand !== undefined && first !== undefined && (
        <GrandRow
          api={api}
          grand={condensed.grand}
          first={first}
          width={width}
          labelsOf={labelsOf}
        />
      )}
      {drummers.map((each) => (
        <DrumRows
          key={each.thread.id}
          each={each}
          width={width}
          labels={labelsOf(each.thread.id)}
        />
      ))}
    </>
  );
}

/** Condensed: every pitched part on one grand staff, and each thread's drums under it. A view only; editing stays in Separate parts. */
export const CondensedRows = memo(CondensedRowsDrawing);
