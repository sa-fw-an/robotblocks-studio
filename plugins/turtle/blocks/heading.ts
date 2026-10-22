import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'heading',
  palette: 'graphics',
  shape: 'value',
  gives: 'number',
  run: (ctx) => findTurtle(ctx).heading,
});
