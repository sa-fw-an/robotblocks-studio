import { stepY } from '../staff-layout';
import { timeX } from '../timeline';
import type { WrittenStaffPlan } from '../written-staff-plan';
import type { PlannedNote } from '../written-notes';

// The middle line of each staff, where rests are centred: B4 on a treble or drum staff, D3 on a bass staff.
const TREBLE_MIDDLE = 34;
const BASS_MIDDLE = 22;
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

function middleOf(plan: WrittenStaffPlan): number {
  return plan.clef === 'bass' ? BASS_MIDDLE : TREBLE_MIDDLE;
}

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

// A whole rest hangs from the line above the middle; a half rest sits on the middle line; a
// whole-bar rest is a whole rest in the middle of its bar, in any meter.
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
  const { written } = note;
  const middle = middleOf(plan);
  const isWholeBar = written.isWholeBarRest === true;
  const x = isWholeBar ? timeX(note.at + note.seconds / 2) : timeX(note.at);
  const bottom = written.value.bottom;
  // On a one-line staff the whole rest hangs from its only line.
  const hangsFrom = plan.clef === 'line' ? middle : middle + 2;
  if (isWholeBar || bottom === 1) return <BlockRest x={x} y={stepY(plan.range, hangsFrom)} />;
  const y = stepY(plan.range, middle);
  const dot = written.dots > 0 && (
    <circle className="live-score-rest" cx={REST_DOT_GAP} cy={-FLAG_GAP} r={DOT_RADIUS} />
  );
  // A dotted half rest is a beat of 6/4, or half a bar of 12/8.
  if (bottom === 2) {
    return (
      <g transform={`translate(${String(x)} ${String(y)})`}>
        <BlockRest x={0} y={-BLOCK_REST_HEIGHT} />
        {dot}
      </g>
    );
  }
  const flags = Math.round(Math.log2(bottom / 4));
  return (
    <g className="live-score-rest-figure" transform={`translate(${String(x)} ${String(y)})`}>
      {flags === 0 ? <path d={QUARTER_REST} /> : <FlaggedRest flags={flags} />}
      {dot}
    </g>
  );
}
