import type { BarLine } from '../bars';
import type { Labels } from '../note-labels';
import { staffHeight } from '../staff-layout';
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
  showsTempo: boolean;
};

/** A thread's pitches or drums as sheet music, spaced by run time: lines and bar lines, signatures, rests, stems and beams, ties, tuplets, and the notes. */
export function WrittenStaff({ plan, barLines, width, labels, showsTempo }: WrittenStaffProps) {
  const { clef, range } = plan;
  const tempoWords = (tempo: number) =>
    labels.words('tempoMark').replace('{bpm}', String(Math.round(tempo)));
  const signatures = showsTempo ? { clef, range, tempoWords } : { clef, range };
  return (
    <svg className="live-score-staff" width={width} height={staffHeight(range)}>
      <StaffFrame clef={clef} range={range} barLines={barLines} width={width} />
      <StaffSignatures plan={plan} props={signatures} />
      <WrittenMarks plan={plan} />
      <WrittenStems plan={plan} />
      <WrittenHeads plan={plan} labels={labels} />
    </svg>
  );
}
