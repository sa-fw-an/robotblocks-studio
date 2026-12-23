import { expect, test } from 'vitest';
import { followCurrentEngine } from '../src/app/current-engine';
import { findPreset } from '../src/presets/shipped-presets';
import { startWithProject } from './test-base';

test("Play through the current engine keeps Play's options, so a tool's run pauses at its block", async () => {
  const base = await startWithProject('forever.json');
  const view = {
    base,
    preset: findPreset('starter', []),
    changes: { pluginsOn: [], pluginsOff: [] },
  };
  const engine = followCurrentEngine({ read: () => view, whenBuilt: () => Promise.resolve() });

  await engine.play(1, { pauseAt: ['a2'] });
  base.clock.advance(0);

  expect(base.engine.status()).toBe('paused');
});

test('Play pressed while plugins load waits, then plays on the new engine, not the stopped one', async () => {
  const oldBase = await startWithProject('forever.json');
  const newBase = await startWithProject('forever.json');
  const preset = findPreset('starter', []);
  const changes = { pluginsOn: [], pluginsOff: [] };
  let view = { base: oldBase, preset, changes };
  let finishBuilding = () => {};
  const building = new Promise<void>((resolve) => (finishBuilding = resolve));
  const engine = followCurrentEngine({ read: () => view, whenBuilt: () => building });

  const playing = engine.play(1);
  view = { base: newBase, preset, changes };
  finishBuilding();
  await playing;

  expect(oldBase.engine.status()).toBe('stopped');
  expect(newBase.engine.status()).toBe('running');
});

test('Stop pressed while Play waits for plugins cancels that Play', async () => {
  const base = await startWithProject('forever.json');
  const view = {
    base,
    preset: findPreset('starter', []),
    changes: { pluginsOn: [], pluginsOff: [] },
  };
  let finishBuilding = () => {};
  const building = new Promise<void>((resolve) => (finishBuilding = resolve));
  const engine = followCurrentEngine({ read: () => view, whenBuilt: () => building });

  const playing = engine.play(1);
  engine.stop();
  finishBuilding();
  await playing;

  expect(base.engine.status()).toBe('stopped');
});
