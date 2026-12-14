import { defineBlock } from '@rbs/plugin-api';
import { arcMoves } from '../curves';
import { poseOf, sendMoved } from '../moved-message';
import { moveTurtle } from '../moving';
import { angleSlot } from '../slots';
import { findTurtle, normalHeading } from '../turtles';

// A limit, so a huge angle can't freeze the page.
const MOST_ARC_DEGREES = 45000;

export default defineBlock({
  name: 'arc',
  palette: 'graphics',
  shape: 'command',
  // Draws a full circle.
  example: {
    name: 'logic.start',
    inside: { do: [{ name: 'turtle.arc', slots: { angle: 360, radius: 50 } }] },
  },
  slots: {
    angle: { ...angleSlot(90), rules: { min: -MOST_ARC_DEGREES, max: MOST_ARC_DEGREES } },
    radius: { type: 'number', default: 100, rules: { min: 0 }, quickPicks: [25, 50, 100, 200] },
  },
  run(ctx, { angle, radius }) {
    const turtle = findTurtle(ctx);
    const from = poseOf(turtle);
    const moves = arcMoves(turtle.heading, angle, radius);
    turtle.heading = normalHeading(turtle.heading + angle);
    moveTurtle(ctx, turtle, moves, angle);
    sendMoved(ctx, from, { kind: 'arc', angle, radius });
  },
});
