import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'wait',
  palette: 'extras',
  shape: 'command',
  // Prints ready, waits a second, then prints go.
  example: {
    name: 'logic.start',
    inside: {
      do: [
        { name: 'logic.print', slots: { value: 'ready' } },
        { name: 'logic.wait' },
        { name: 'logic.print', slots: { value: 'go' } },
      ],
    },
  },
  slots: { seconds: { type: 'number', default: 1, rules: { min: 0 }, quickPicks: [0.5, 1, 2] } },
  *run(ctx, { seconds }) {
    yield* ctx.wait(seconds);
  },
});
