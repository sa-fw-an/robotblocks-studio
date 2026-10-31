import type { BarLine } from '../bars';
import type { DrumStaffPlan, PlannedDrum } from '../drum-staff-plan';
import { staffHeight, stepY } from '../staff-layout';
import type { StaffRange } from '../staff-layout';
import { timeX } from '../timeline';
import { LedgerLines, NoteTail, StaffFrame } from './staff-frame';

const HEAD_SIZE = 4;
// The short name of each drum's instrument, like `snare` for `drums.snare`, for its tooltip.
const INSTRUMENT_PREFIX = /^[^.]+\./;

function DrumHead({ drum, x, y }: { drum: PlannedDrum; x: number; y: number }) {
  if (drum.shape === 'cross') {
    return (
      <g className="live-score-cross">
        <line x1={x - HEAD_SIZE} y1={y - HEAD_SIZE} x2={x + HEAD_SIZE} y2={y + HEAD_SIZE} />
        <line x1={x - HEAD_SIZE} y1={y + HEAD_SIZE} x2={x + HEAD_SIZE} y2={y - HEAD_SIZE} />
      </g>
    );
  }
  if (drum.shape === 'diamond') {
    const corners = [
      [x, y - HEAD_SIZE],
      [x + HEAD_SIZE, y],
      [x, y + HEAD_SIZE],
      [x - HEAD_SIZE, y],
    ];
    return (
      <polygon
        className="live-score-head"
        points={corners.map((corner) => corner.join(',')).join(' ')}
      />
    );
  }
  return <circle className="live-score-head" cx={x} cy={y} r={HEAD_SIZE} />;
}

function DrumNote({ drum, range }: { drum: PlannedDrum; range: StaffRange }) {
  const x = timeX(drum.note.start);
  const y = stepY(range, drum.step);
  return (
    <g role="button" className="live-score-note" data-block={drum.block}>
      <title>{drum.instrument.replace(INSTRUMENT_PREFIX, '')}</title>
      <NoteTail start={drum.note.start} length={drum.note.length} y={y} />
      <LedgerLines x={x} step={drum.step} clef="treble" range={range} />
      <DrumHead drum={drum} x={x} y={y} />
    </g>
  );
}

/** A thread's drum staff, drawn by run time, with the standard drum key's heads. */
export function DrumStaff(props: { plan: DrumStaffPlan; barLines: BarLine[]; width: number }) {
  const { plan, barLines, width } = props;
  return (
    <svg className="live-score-staff" width={width} height={staffHeight(plan.range)}>
      <StaffFrame clef="treble" range={plan.range} barLines={barLines} width={width} />
      {plan.drums.map((drum, index) => (
        <DrumNote key={index} drum={drum} range={plan.range} />
      ))}
    </svg>
  );
}
