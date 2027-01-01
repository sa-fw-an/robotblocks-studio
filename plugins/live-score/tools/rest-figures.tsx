import { useContext } from 'react';
import { restPlace } from '../rest-place';
import { STEP_PIXELS } from '../staff-layout';
import type { WrittenStaffPlan } from '../written-staff-plan';
import type { PlannedNote } from '../written-notes';
import { TimelineContext } from './timeline-context';

const BLOCK_REST_HALF_WIDTH = 5;
const BLOCK_REST_HEIGHT = 4;
const DOT_RADIUS = 1.2;
const REST_DOT_GAP = 8;
// A quarter rest's zigzag, around the middle line: its corners, then the hook at its foot.
const QUARTER_REST = 'M -2 -11 L 3 -5 L -2 0 L 3 5 Q -4 3 0 10';
// An eighth rest and shorter: a slanting stem with one blob and curl for each flag.
const FLAG_BLOB_RADIUS = 2;
const FLAG_GAP = 5;
const STEM_TOP = -5;
const STEM_LENGTH = 13;
const STEM_SLANT = 4;

function FlaggedRest({ flags }: { flags: number }) {
  const bottom = STEM_TOP + STEM_LENGTH + (flags - 1) * FLAG_GAP;
  const slantAt = (y: number) =>
    STEM_SLANT - 1 - ((y - STEM_TOP) / (bottom - STEM_TOP)) * STEM_SLANT;
  return (
    <>
      <path
        d={`M ${String(slantAt(STEM_TOP))} ${String(STEM_TOP)} L ${String(slantAt(bottom))} ${String(bottom)}`}
      />
      {[...Array(flags).keys()].map((flag) => {
        const y = STEM_TOP + flag * FLAG_GAP;
        return (
          <g key={flag}>
            <circle className="live-score-rest" cx={-3} cy={y + 1} r={FLAG_BLOB_RADIUS} />
            <path
              d={`M -3 ${String(y + 2)} Q 0 ${String(y + 3)} ${String(slantAt(y))} ${String(y)}`}
            />
          </g>
        );
      })}
    </>
  );
}

// A whole rest hangs below its line; a half rest sits on its line.
function BlockRest({ x, y }: { x: number; y: number }) {
  return (
    <rect
      className="live-score-rest"
      x={x - BLOCK_REST_HALF_WIDTH}
      y={y}
      width={BLOCK_REST_HALF_WIDTH * 2}
      height={BLOCK_REST_HEIGHT}
    />
  );
}

/** A rest, drawn by its value, at its run time on the middle of its staff. */
export function Rest({ note, plan }: { note: PlannedNote; plan: WrittenStaffPlan }) {
  const { figure, flags, x, y } = restPlace(note, plan, useContext(TimelineContext));
  if (figure === 'whole') return <BlockRest x={x} y={y} />;
  // A dot sits in the space above the middle line.
  const dot = note.written.dots > 0 && (
    <circle className="live-score-rest" cx={REST_DOT_GAP} cy={-STEP_PIXELS} r={DOT_RADIUS} />
  );
  // A dotted half rest is a beat of 6/4, or half a bar of 12/8.
  if (figure === 'half') {
    return (
      <g transform={`translate(${String(x)} ${String(y)})`}>
        <BlockRest x={0} y={-BLOCK_REST_HEIGHT} />
        {dot}
      </g>
    );
  }
  return (
    <g className="live-score-rest-figure" transform={`translate(${String(x)} ${String(y)})`}>
      {flags === 0 ? <path d={QUARTER_REST} /> : <FlaggedRest flags={flags} />}
      {dot}
    </g>
  );
}
