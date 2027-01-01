import { memo } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { Labels } from '../note-labels';
import type { GrandLayout, ScoreLayout, ThreadLayout } from '../score-layout';
import type { Timeline } from '../timeline';
import { CondensedStaff } from './condensed-staff';
import { EmptyScore } from './empty-score';
import { threadName } from './score-rows';
import { ClefSign, PercussionSign, StaffRow } from './staff-name';
import { keyPlaces } from './staff-signatures';
import { WrittenStaff } from './written-staff';

type GrandRowProps = {
  api: PluginApi;
  layout: GrandLayout;
  timeline: Timeline;
  width: number;
  labelsOf: (thread: number) => Labels;
};

function GrandRow({ api, layout, timeline, width, labelsOf }: GrandRowProps) {
  const { grand, bars, thread } = layout;
  const name = api.text.find('condensed.name');
  const labels = { words: (key: string) => api.text.find(key), threadName: name };
  // The key comes from the first part, as the grand staff's signatures do.
  const keyPlan = { ...grand.plan, notes: grand.firstNotes };
  const keys = keyPlaces(keyPlan, bars, timeline);
  return (
    <StaffRow
      thread={thread.id}
      name={name}
      kind="pitch"
      sign={<ClefSign clef="grand" range={grand.plan.range} keys={keys} />}
    >
      <CondensedStaff
        grand={grand}
        barLines={bars}
        width={width}
        labels={labels}
        labelsOf={labelsOf}
      />
    </StaffRow>
  );
}

type DrumRowsProps = { layout: ThreadLayout; width: number; labels: Labels };

// A thread's drum kit and percussion line keep their own staves, as in Separate parts.
function DrumRows({ layout, width, labels }: DrumRowsProps) {
  const { thread, bars, kit, line } = layout;
  const shown = [kit, line].flatMap((plan) => (plan === undefined ? [] : [plan]));
  return shown.map((plan, index) => (
    <StaffRow
      key={plan.kind}
      thread={thread.id}
      name={index === 0 ? labels.threadName : ''}
      kind={plan.kind}
      sign={<PercussionSign clef={plan.kind === 'line' ? 'line' : 'treble'} range={plan.range} />}
    >
      <WrittenStaff plan={plan} barLines={bars} width={width} labels={labels} hasTempo={false} />
    </StaffRow>
  ));
}

type CondensedRowsProps = { api: PluginApi; layout: ScoreLayout; width: number };

/** Condensed: every pitched part on one grand staff, and each thread's drums under it. A view only; editing stays in Separate parts. */
export const CondensedRows = memo(function CondensedRows(props: CondensedRowsProps) {
  const { api, layout, width } = props;
  const { threads, condensed, grand, timeline } = layout;
  if (condensed?.isAvailable !== true) {
    return <EmptyScore words={api.text.find('condensed.unavailable')} />;
  }
  const words = (key: string) => api.text.find(key);
  const labelsOf = (id: number) => {
    const found = threads.find(({ thread }) => thread.id === id)?.thread;
    return { words, threadName: found === undefined ? '' : threadName(api, found) };
  };
  const drummers = threads.filter(({ thread }) =>
    condensed.drumThreads.some((drummer) => drummer.thread === thread.id),
  );
  return (
    <>
      {grand !== undefined && (
        <GrandRow api={api} layout={grand} timeline={timeline} width={width} labelsOf={labelsOf} />
      )}
      {drummers.map((each) => (
        <DrumRows
          key={each.thread.id}
          layout={each}
          width={width}
          labels={labelsOf(each.thread.id)}
        />
      ))}
    </>
  );
});
