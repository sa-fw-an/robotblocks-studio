import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'y',
  palette: 'graphics',
  shape: 'value',
  gives: 'number',
  run: (ctx) => findTurtle(ctx).y,
});
