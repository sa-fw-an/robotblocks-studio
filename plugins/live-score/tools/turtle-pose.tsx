import type { PlannedMove } from '../turtle-clef-plan';

// A grace move's pose is drawn smaller, as its move is.
const GRACE_SCALE = 0.6;
// The turtle's legs, seen from above: front pair, then back pair.
const LEGS = [
  { x: -3.4, y: -2, angle: -30 },
  { x: 3.4, y: -2, angle: 30 },
  { x: -3, y: 3, angle: 35 },
  { x: 3, y: 3, angle: -35 },
];
const LEG_RADIUS_X = 1.5;
const LEG_RADIUS_Y = 0.8;
const HEAD_Y = -4.6;
const HEAD_RADIUS = 1.5;
const SHELL_Y = 0.5;
const SHELL_RADIUS_X = 3;
const SHELL_RADIUS_Y = 3.8;

// Seen from above and facing up, like the stage's turtle, so turning it shows the heading.
function TurtleGlyph() {
  return (
    <>
      {LEGS.map(({ x, y, angle }) => (
        <ellipse
          key={angle}
          className="live-score-pose-skin"
          cx={x}
          cy={y}
          rx={LEG_RADIUS_X}
          ry={LEG_RADIUS_Y}
          transform={`rotate(${String(angle)} ${String(x)} ${String(y)})`}
        />
      ))}
      <circle className="live-score-pose-skin" cy={HEAD_Y} r={HEAD_RADIUS} />
      <ellipse
        className="live-score-pose-shell"
        cy={SHELL_Y}
        rx={SHELL_RADIUS_X}
        ry={SHELL_RADIUS_Y}
      />
    </>
  );
}

/** A tiny turtle under each move, facing the heading the move left it with, as a dance score draws its figures (11 §6.4). */
export function TurtlePoses({ moves, y }: { moves: PlannedMove[]; y: number }) {
  return (
    <g aria-hidden>
      {moves.map(({ move, x, isGrace }, index) => {
        if (move.to === undefined) return null;
        const scale = isGrace ? ` scale(${String(GRACE_SCALE)})` : '';
        // 0 is up and a turn is clockwise, the same way SVG's rotate turns on screen.
        const turn = ` rotate(${String(move.to.heading)})`;
        return (
          <g
            key={index}
            className="live-score-pose"
            transform={`translate(${String(x)} ${String(y)})${scale}${turn}`}
          >
            <TurtleGlyph />
          </g>
        );
      })}
    </g>
  );
}
