import type { BarLine } from '../bars';
import type { Labels } from '../note-labels';
import { staffHeight, staffLines, stepY } from '../staff-layout';
import { capitalized } from '../instrument-names';
import { timeX } from '../timeline';
import type { WrittenStaffPlan } from '../written-staff-plan';
import { StaffSignatures } from './staff-signatures';
import { StaffFrame } from './staff-frame';
import { WrittenHeads } from './written-heads';
import { WrittenMarks } from './written-marks';
import { WrittenStems } from './written-stems';

type WrittenStaffProps = {
  plan: WrittenStaffPlan;
  barLines: BarLine[];
  width: number;
  labels: Labels;
  // Only the thread's top staff shows the tempo.
  hasTempo: boolean;
  // Words above the staff where the instrument changes, like "to Flute".
  instrumentMarks?: InstrumentMark[];
};

/** Words above a staff at a run time, like "to Flute". */
export type InstrumentMark = { at: number; words: string };

// Instrument changes sit above the tempo marks, as scores write them over the staff.
const INSTRUMENT_ABOVE = 28;
// A percussion line's names sit clear of its up stems, which are an octave long.
const LINE_NAME_ABOVE = 34;

function InstrumentMarks({ marks, plan }: { marks: InstrumentMark[]; plan: WrittenStaffPlan }) {
  const top = stepY(plan.range, Math.max(...staffLines(plan.clef)));
  return marks.map((mark) => (
    <text
      key={mark.at}
      className="live-score-instrument"
      x={timeX(mark.at)}
      y={top - INSTRUMENT_ABOVE}
    >
      {mark.words}
    </text>
  ));
}

// A percussion line names its sound above the note, where the sound changes, as orchestral
// percussion parts do.
function LineSoundNames({ plan }: { plan: WrittenStaffPlan }) {
  const top = stepY(plan.range, Math.max(...staffLines(plan.clef)));
  let shown = '';
  return plan.notes.map((note) => {
    const names = note.sounds.map(({ drum }) => capitalized(drum?.name ?? '')).join(' + ');
    if (names === '' || names === shown) return null;
    shown = names;
    return (
      <text
        key={note.at}
        className="live-score-instrument"
        x={timeX(note.at)}
        y={top - LINE_NAME_ABOVE}
      >
        {names}
      </text>
    );
  });
}

/** A thread's pitches or drums as sheet music, spaced by run time: lines and bar lines, signatures, rests, stems and beams, ties, tuplets, and the notes. */
export function WrittenStaff(props: WrittenStaffProps) {
  const { plan, barLines, width, labels, hasTempo, instrumentMarks = [] } = props;
  const { clef, range } = plan;
  const tempoWords = (tempo: number) =>
    labels.words('tempoMark').replace('{bpm}', String(Math.round(tempo)));
  const { meterNumbers } = labels;
  const signatures = hasTempo
    ? { clef, range, meterNumbers, tempoWords }
    : { clef, range, meterNumbers };
  return (
    <svg className="live-score-staff" width={width} height={staffHeight(range)}>
      <StaffFrame clef={clef} range={range} barLines={barLines} width={width} labels={labels} />
      <StaffSignatures plan={plan} barLines={barLines} props={signatures} />
      <WrittenMarks plan={plan} />
      <WrittenStems plan={plan} />
      <WrittenHeads plan={plan} labels={labels} />
      <InstrumentMarks marks={instrumentMarks} plan={plan} />
      {plan.kind === 'line' && <LineSoundNames plan={plan} />}
    </svg>
  );
}
