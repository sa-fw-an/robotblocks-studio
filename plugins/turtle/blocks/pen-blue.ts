import { defineBlock } from '@rbs/plugin-api';
import { penColorPart } from '../pen-color-part';

export default defineBlock({
  name: 'pen-blue',
  palette: 'pen',
  shape: 'value',
  gives: 'number',
  run: (ctx) => penColorPart(ctx, 'blue'),
});
