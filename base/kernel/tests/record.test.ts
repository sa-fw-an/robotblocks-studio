import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeBaseStandIns, startPlugins } from '../src/index';
import { makePlugin } from './test-plugins';

type Recorded = { name: string; runTime: number; data: PlainValue };

async function startBell(recorded: Recorded[]) {
  const standIns = makeBaseStandIns();
  const base = {
    ...standIns,
    engine: {
      ...standIns.engine,
      record: (name: string, runTime: number, data: PlainValue) => {
        recorded.push({ name, runTime, data });
      },
    },
  };
  return startPlugins({
    catalog: [makePlugin('bell'), makePlugin('horn')],
    chosen: ['bell', 'horn'],
    base,
    reportError: (error) => {
      throw error;
    },
  });
}

test('a plugin records bookings under its own names', async () => {
  const recorded: Recorded[] = [];
  const kernel = await startBell(recorded);

  kernel.apiFor('bell').engine.record('bell.ring', 0.5, { loud: true });

  expect(recorded).toEqual([{ name: 'bell.ring', runTime: 0.5, data: { loud: true } }]);
});

test("a plugin can't record a booking under another plugin's name", async () => {
  const recorded: Recorded[] = [];
  const kernel = await startBell(recorded);

  expect(() => {
    kernel.apiFor('bell').engine.record('horn.toot', 0, 1);
  }).toThrow(`bell can't record "horn.toot"`);
  expect(recorded).toEqual([]);
});
