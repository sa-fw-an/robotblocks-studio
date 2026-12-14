import { defineBlock } from '@rbs/plugin-api';
import memory from '../memory';

export default defineBlock({
  name: 'input',
  palette: 'action',
  shape: 'value',
  gives: 'anything',
  slots: { number: { type: 'number', default: 1, rules: { min: 1, whole: true } } },
  run(ctx, { number }) {
    const inputs = ctx.memory(memory).calls.at(-1)?.inputs;
    if (inputs === undefined) return ctx.fail('notInAction');
    const value = inputs[number - 1];
    if (value === undefined) return ctx.fail('noInput', { number });
    return value;
  },
});
