import { memo } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicSettingsService } from '../../music/services';
import { instrumentChanges, instrumentName } from '../instrument-names';
import type { LiveThread } from '../live-score';
import { findLoopBrackets } from '../loop-brackets';
import type { Labels } from '../note-labels';
import { planPathStrip } from '../path-strip-plan';
import { planPianoRoll } from '../piano-roll-plan';
import type { ScoreLayout, ThreadLayout } from '../score-layout';
import { timeX } from '../timeline';
import type { Timeline } from '../timeline';
import { planTurtleClef } from '../turtle-clef-plan';
import type { WrittenStaffPlan } from '../written-staff-plan';
import { LoopBrackets } from './loop-brackets';
import { PathStrip } from './path-strip';
import { PianoKeys } from './piano-keys';
import { PianoRoll } from './piano-roll';
import { TurtleClef, TurtleClefSign } from './turtle-clef';
import { barLineX } from './staff-frame';
import { ClefSign, PercussionSign, StaffRow } from './staff-name';
import { keyPlaces } from './staff-signatures';
import { WrittenStaff } from './written-staff';
import type { InstrumentMark } from './written-staff';

/** One staff of a thread: its kind, the sign in its name cell, and its drawing along the timeline. */
type Staff = { kind: string; sign: ReactNode; drawing: ReactNode };

type StaffParts = {
  api: PluginApi;
  layout: ThreadLayout;
  timeline: Timeline;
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
  const { layout, width, labels } = parts;
  return (
    <WrittenStaff
      plan={plan}
      barLines={layout.bars}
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
  const [first, ...later] = instrumentChanges(parts.layout.thread.notes);
  const marks = later.map(({ at, instrument }) => {
    const name = instrumentName(api, instrument);
    return { at, words: labels.words('instrumentChange').replace('{instrument}', name) };
  });
  return first === undefined ? { marks } : { first: instrumentName(api, first.instrument), marks };
}

// One switch turns every pitch staff into a piano roll.
function pitchStaff(parts: StaffParts): Staff | undefined {
  const { api, layout, timeline, width, labels } = parts;
  const { thread, written, bars, pitch: plan } = layout;
  if (written.pitch === undefined) return undefined;
  if (plan !== undefined) {
    const { first, marks } = instrumentWords(parts);
    return {
      kind: 'pitch',
      sign: (
        <ClefSign
          clef={plan.clef}
          range={plan.range}
          keys={keyPlaces(plan, bars, timeline)}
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
  const plan = parts.layout.line;
  if (plan === undefined) return undefined;
  return {
    kind: 'line',
    sign: <PercussionSign clef="line" range={plan.range} />,
    drawing: writtenDrawing(parts, plan, hasTempo),
  };
}

// A thread's drawing: the path strip over the turtle clef, once it moves.
function turtleStaves({ layout, timeline, width, labels }: StaffParts, isRoll: boolean): Staff[] {
  const { thread, bars } = layout;
  const moves = planTurtleClef(thread.moves, timeline);
  if (moves.length === 0) return [];
  // The squares start at the bar lines of the staff above.
  const lineX = ({ at, room }: { at: number; room: number }) =>
    isRoll ? timeX(timeline, at) : barLineX(timeline, at, room);
  // The path strip takes only the bars after the first, each of which has a line.
  const squares = planPathStrip(thread.moves, thread.notes[0]?.bar ?? 1, bars.slice(1));
  return [
    {
      kind: 'path',
      sign: null,
      drawing: <PathStrip squares={squares} lineX={lineX} width={width} />,
    },
    {
      kind: 'turtle',
      sign: <TurtleClefSign words={labels.words} moves={thread.moves} />,
      drawing: <TurtleClef moves={moves} width={width} labels={labels} />,
    },
  ];
}

// A thread's staves, top to bottom; a staff shows only once something lands on it.
function threadStaves(parts: StaffParts): Staff[] {
  const { layout, timeline, width, labels } = parts;
  const { thread, kit } = layout;
  const staves: Staff[] = [];
  const brackets = findLoopBrackets(thread, timeline);
  if (brackets.length > 0) {
    staves.push({
      kind: 'loops',
      sign: null,
      drawing: <LoopBrackets brackets={brackets} width={width} labels={labels} />,
    });
  }
  const pitch = pitchStaff(parts);
  if (pitch !== undefined) staves.push(pitch);
  if (kit !== undefined) {
    staves.push({
      kind: 'drum',
      sign: <PercussionSign clef="treble" range={kit.range} />,
      drawing: writtenDrawing(parts, kit, pitch === undefined),
    });
  }
  const line = percussionLine(parts, pitch === undefined && kit === undefined);
  if (line !== undefined) staves.push(line);
  staves.push(...turtleStaves(parts, pitch?.kind === 'roll'));
  return staves;
}

type ThreadRowsProps = { api: PluginApi; layout: ThreadLayout; timeline: Timeline; width: number };

// The thread's name shows once, on its top staff.
function ThreadRows({ api, layout, timeline, width }: ThreadRowsProps) {
  const name = threadName(api, layout.thread);
  const labels = { words: (key: string) => api.text.find(key), threadName: name };
  return threadStaves({ api, layout, timeline, width, labels }).map((staff, index) => (
    <StaffRow
      key={staff.kind}
      thread={layout.thread.id}
      name={index === 0 ? name : ''}
      kind={staff.kind}
      sign={staff.sign}
    >
      {staff.drawing}
    </StaffRow>
  ));
}

type ScoreRowsProps = { api: PluginApi; layout: ScoreLayout; width: number };

/** Every thread's staves, drawn again only when the score changes, not on every playhead frame. */
export const ScoreRows = memo(function ScoreRows({ api, layout, width }: ScoreRowsProps) {
  return layout.threads.map((each) => (
    <ThreadRows
      key={each.thread.id}
      api={api}
      layout={each}
      timeline={layout.timeline}
      width={width}
    />
  ));
});
