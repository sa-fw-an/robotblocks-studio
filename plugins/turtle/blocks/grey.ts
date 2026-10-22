import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'grey',
  palette: 'pen',
  shape: 'value',
  gives: 'number',
  run: (ctx) => findTurtle(ctx).grey,
});
