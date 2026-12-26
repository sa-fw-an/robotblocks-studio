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

// A turned ellipse drawn with the path's own arcs, from one end to the other and back.
function legOutline({ x, y, angle }: (typeof LEGS)[number]): string {
  const radians = (angle * Math.PI) / 180;
  const across = LEG_RADIUS_X * Math.cos(radians);
  const down = LEG_RADIUS_X * Math.sin(radians);
  const arc = `A${String(LEG_RADIUS_X)} ${String(LEG_RADIUS_Y)} ${String(angle)} 1 0`;
  const start = `${String(x - across)} ${String(y - down)}`;
  return `M${start}${arc} ${String(x + across)} ${String(y + down)}${arc} ${start}Z`;
}

// One shape for all four legs: the browser paints each shape with a turn of its own apart, which is slow in a long score.
const LEGS_OUTLINE = LEGS.map(legOutline).join('');

// Seen from above and facing up, like the stage's turtle, so turning it shows the heading.
function TurtleGlyph() {
  return (
    <>
      <path className="live-score-pose-skin" d={LEGS_OUTLINE} />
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

/** A tiny turtle under each move, facing the heading the move left it with, as a dance score draws its figures. */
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
