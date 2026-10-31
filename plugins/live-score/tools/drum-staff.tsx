import type { BarLine } from '../bars';
import type { DrumHead as DrumHeadShape } from '../../score/services';
import type { DrumStaffPlan, PlannedDrum } from '../drum-staff-plan';
import { drumLabel, drumName } from '../note-labels';
import type { Labels } from '../note-labels';
import { staffHeight, stepY } from '../staff-layout';
import type { StaffRange } from '../staff-layout';
import { timeX } from '../timeline';
import { LedgerLines, NoteTail, StaffFrame } from './staff-frame';

const HEAD_SIZE = 4;

// The corners of a diamond head and of a triangle head, pointing up, around (0, 0).
const HEAD_CORNERS: Partial<Record<DrumHeadShape, number[][]>> = {
  diamond: [
    [0, -HEAD_SIZE],
    [HEAD_SIZE, 0],
    [0, HEAD_SIZE],
    [-HEAD_SIZE, 0],
  ],
  triangle: [
    [0, -HEAD_SIZE],
    [HEAD_SIZE, HEAD_SIZE],
    [-HEAD_SIZE, HEAD_SIZE],
  ],
};

/** A drum's head by the standard drum key: × for cymbals and hi-hat, a diamond, a triangle, or round. */
function DrumHead({ head, x, y }: { head: DrumHeadShape; x: number; y: number }) {
  if (head === 'x') {
    return (
      <g className="live-score-cross">
        <line x1={x - HEAD_SIZE} y1={y - HEAD_SIZE} x2={x + HEAD_SIZE} y2={y + HEAD_SIZE} />
        <line x1={x - HEAD_SIZE} y1={y + HEAD_SIZE} x2={x + HEAD_SIZE} y2={y - HEAD_SIZE} />
      </g>
    );
  }
  const corners = HEAD_CORNERS[head];
  if (corners === undefined) {
    return <circle className="live-score-head" cx={x} cy={y} r={HEAD_SIZE} />;
  }
  const points = corners.map(([dx = 0, dy = 0]) => `${String(x + dx)},${String(y + dy)}`);
  return <polygon className="live-score-head" points={points.join(' ')} />;
}

function DrumNote(props: { drum: PlannedDrum; range: StaffRange; labels: Labels }) {
  const { drum, range, labels } = props;
  const x = timeX(drum.note.start);
  const y = stepY(range, drum.step);
  return (
    <g
      role="button"
      className="live-score-note"
      data-block={drum.block}
      data-note={drum.note.block}
      data-edit="drum"
      data-x={x}
      data-start={drum.note.start}
      aria-label={drumLabel(labels, drum.instrument, drum.note)}
    >
      <title>{drumName(drum.instrument)}</title>
      <NoteTail start={drum.note.start} length={drum.note.length} y={y} />
      <LedgerLines x={x} step={drum.step} clef="treble" range={range} />
      <DrumHead head={drum.head} x={x} y={y} />
    </g>
  );
}

/** A thread's drum staff, drawn by run time, with the standard drum key's heads. */
export function DrumStaff(props: {
  plan: DrumStaffPlan;
  barLines: BarLine[];
  width: number;
  labels: Labels;
}) {
  const { plan, barLines, width, labels } = props;
  return (
    <svg className="live-score-staff" width={width} height={staffHeight(plan.range)}>
      <StaffFrame clef="treble" range={plan.range} barLines={barLines} width={width} />
      {plan.drums.map((drum, index) => (
        <DrumNote key={index} drum={drum} range={plan.range} labels={labels} />
      ))}
    </svg>
  );
}
