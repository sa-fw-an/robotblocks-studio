import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'pen-size',
  palette: 'pen',
  shape: 'value',
  gives: 'number',
  run: (ctx) => findTurtle(ctx).penSize,
});
