import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'pen-color',
  palette: 'pen',
  shape: 'value',
  gives: 'stage.color',
  // The whole colour, so set colour or set background can take it in one piece.
  run(ctx) {
    const { hue, shade, grey } = findTurtle(ctx);
    return { hue, shade, grey };
  },
});
