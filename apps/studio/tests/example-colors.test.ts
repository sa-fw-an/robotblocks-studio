import { expect, test } from 'vitest';
import { runExample } from './example-base';

const NOW = '2026-11-05T00:00:00.000Z';

test('an example run reads a fraction from a maths block as a colour, as the real stage does', async () => {
  const blocks = {
    s: { name: 'logic.start', slots: { name: '' }, inside: { do: 'c' } },
    c: { name: 'turtle.set-color', slots: { color: { block: 'd' } } },
    d: { name: 'logic.divide', slots: { left: 1, right: 3 } },
  };
  const plugins = ['logic', 'stage', 'turtle'].map((name) => ({ name, version: 1 }));
  const project = { format: 1, id: 'p_colors', title: 'Colors', created: NOW, modified: NOW };
  const contents = { plugins, settings: {}, pluginData: {}, assets: [], blocks };
  const stacks = [{ top: 's', x: 20, y: 20 }];

  const run = await runExample(JSON.stringify({ ...project, app: '0.1.0', ...contents, stacks }));

  expect(run.failures).toEqual([]);
});
