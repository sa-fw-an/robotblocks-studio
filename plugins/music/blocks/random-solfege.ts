import { defineBlock } from '@rbs/plugin-api';
import { SOLFEGE } from '../pitch-names';

export default defineBlock({
  name: 'random-solfege',
  palette: 'pitch',
  shape: 'value',
  gives: 'text',
  slots: {
    from: { type: 'dropdown', default: 'do', options: SOLFEGE },
    to: { type: 'dropdown', default: 'ti', options: SOLFEGE },
  },
  // Like v3's random between two solfège names: any name from `from` up to `to`, both included,
  // going on into the next octave when `to` comes first, so sol to re can give la (v3 doRandom).
  run(ctx, { from, to }) {
    const first = SOLFEGE.indexOf(from);
    const last = SOLFEGE.indexOf(to);
    if (first === -1) return ctx.fail('notChoice', { value: from });
    if (last === -1) return ctx.fail('notChoice', { value: to });
    const steps = last >= first ? last - first : last + SOLFEGE.length - first;
    const picked = first + Math.floor(ctx.random() * (steps + 1));
    return SOLFEGE[picked % SOLFEGE.length] ?? from;
  },
});
