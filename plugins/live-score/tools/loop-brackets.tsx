import type { LoopBracket } from '../loop-brackets';
import type { Labels } from '../note-labels';

// Each level of nesting is one band, the outer loop in the band above.
const LEVEL_HEIGHT = 16;
const BOTTOM_GAP = 4;
// The bracket's line sits low in its band, with its ends turned down and its passes above.
const LINE_BELOW_TOP = 11;
const END_TICK = 4;
const DIVIDER_TICK = 3;
const PASSES_GAP = 3;
// A bracket starts just before its first note's accidental and ends a little after its last note.
const BEFORE_FIRST = 12;
const AFTER_LAST = 4;
// A divider sits halfway back to the move before, as grace moves are 12 pixels apart.
const BEFORE_PASS = 6;

// How tall the band of brackets is: one band per level of nesting.
function bracketsHeight(brackets: readonly LoopBracket[]): number {
  const levels = Math.max(0, ...brackets.map((bracket) => bracket.level + 1));
  return levels * LEVEL_HEIGHT + BOTTOM_GAP;
}

type BracketProps = { bracket: LoopBracket; height: number; labels: Labels };

function Bracket({ bracket, height, labels }: BracketProps) {
  const left = bracket.left - BEFORE_FIRST;
  const right = bracket.right + AFTER_LAST;
  const y = height - BOTTOM_GAP - (bracket.level + 1) * LEVEL_HEIGHT + LINE_BELOW_TOP;
  const passes = String(bracket.passes);
  return (
    <g
      role="button"
      className="live-score-note live-score-loop"
      data-block={bracket.loop}
      data-x={left}
      aria-label={labels
        .words('loops.label')
        .replace('{passes}', passes)
        .replace('{thread}', labels.threadName)}
    >
      <path
        className="live-score-loop-line"
        d={`M ${String(left)} ${String(y + END_TICK)} V ${String(y)} H ${String(right)} V ${String(y + END_TICK)}`}
      />
      {bracket.dividers.map((divider) => {
        const x = divider - BEFORE_PASS;
        return (
          <line
            key={divider}
            className="live-score-loop-divider"
            x1={x}
            x2={x}
            y1={y - DIVIDER_TICK}
            y2={y + DIVIDER_TICK}
          />
        );
      })}
      <text className="live-score-loop-passes" x={left + PASSES_GAP} y={y - PASSES_GAP}>
        {labels.words('loops.passes').replace('{passes}', passes)}
      </text>
    </g>
  );
}

/** The loop brackets above a thread's staves: one per run of notes a loop repeated, marked with its passes, nested loops stacked (11 §6.4). */
export function LoopBrackets(props: { brackets: LoopBracket[]; width: number; labels: Labels }) {
  const { brackets, width, labels } = props;
  const height = bracketsHeight(brackets);
  return (
    <svg className="live-score-staff" width={width} height={height}>
      {brackets.map((bracket, index) => (
        <Bracket key={index} bracket={bracket} height={height} labels={labels} />
      ))}
    </svg>
  );
}
