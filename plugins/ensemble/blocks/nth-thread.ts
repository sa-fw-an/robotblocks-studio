import { defineBlock } from '@rbs/plugin-api';
import { listMembers } from '../members';

export default defineBlock({
  name: 'nth-thread',
  palette: 'ensemble',
  shape: 'value',
  gives: 'text',
  slots: { number: { type: 'number', default: 1, rules: { min: 1, whole: true } } },
  run(ctx, { number }) {
    const member = listMembers(ctx)[number - 1];
    return member?.name ?? ctx.fail('noThreadNumber', { number });
  },
});
