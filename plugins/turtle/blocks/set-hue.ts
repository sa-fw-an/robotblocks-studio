import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';
import { wrapIntoRange } from '../wrap-into-range';

const HUES = 100;

export default defineBlock({
  name: 'set-hue',
  palette: 'pen',
  shape: 'command',
  slots: {
    hue: { type: 'number', default: 0, quickPicks: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90] },
  },
  // Hue goes round the colour wheel, so 110 is the same as 10 (11 §9).
  run(ctx, { hue }) {
    findTurtle(ctx).hue = wrapIntoRange(hue, 0, HUES);
  },
});
