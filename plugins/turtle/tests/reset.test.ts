import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { definePlugin, PLUGIN_API_VERSION } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import forward from '../blocks/forward';
import contents from '../main';
import info from '../plugin';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import { makeFakeStage } from './fake-stage';
import type { FakeStage } from './fake-stage';

// A plugin's tests may not import another plugin, so the stage is a stand-in giving the fake service (03 §13).
function startWithFakeStage(stage: FakeStage) {
  const label = { name: 'stage', version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  const stageContents = definePlugin({
    start(api) {
      api.services.provide('stage', stage);
    },
  });
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      { info: { ...label, needs: [] }, load: () => Promise.resolve(stageContents) },
    ],
    chosen: [info.name],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
}

test('Stop and re-run: turtles go home. Reset takes the old turtles off the stage at run time 0', async () => {
  const stage = makeFakeStage();
  const kernel = await startWithFakeStage(stage);
  const run = makeFakeRun(stage);
  runBlock(forward, makeFakeThread(run, 's1'), { steps: 10 });
  runBlock(forward, makeFakeThread(run, 's2'), { steps: 10 });

  contents.run?.reset?.(kernel.apiFor('turtle'), { isHeadless: false });

  expect(stage.bookings.filter((booking) => booking.kind === 'hideSprite')).toEqual([
    { at: 0, kind: 'hideSprite', id: 'turtle.s1' },
    { at: 0, kind: 'hideSprite', id: 'turtle.s2' },
  ]);
});

test('a second reset has no old turtles left to take off', async () => {
  const stage = makeFakeStage();
  const kernel = await startWithFakeStage(stage);
  runBlock(forward, makeFakeThread(makeFakeRun(stage)), { steps: 10 });
  contents.run?.reset?.(kernel.apiFor('turtle'), { isHeadless: false });
  const bookingsBefore = stage.bookings.length;

  contents.run?.reset?.(kernel.apiFor('turtle'), { isHeadless: false });

  expect(stage.bookings).toHaveLength(bookingsBefore);
});

test('a headless Play takes no turtles off the screen; the next Play with a screen still does', async () => {
  const stage = makeFakeStage();
  const kernel = await startWithFakeStage(stage);
  runBlock(forward, makeFakeThread(makeFakeRun(stage), 's1'), { steps: 10 });
  const hidden = () => stage.bookings.filter((booking) => booking.kind === 'hideSprite');

  contents.run?.reset?.(kernel.apiFor('turtle'), { isHeadless: true });
  expect(hidden()).toEqual([]);
  contents.run?.reset?.(kernel.apiFor('turtle'), { isHeadless: false });

  expect(hidden()).toEqual([{ at: 0, kind: 'hideSprite', id: 'turtle.s1' }]);
});

test('turtle needs only the stage, never music or sound', () => {
  expect(info.needs).toEqual(['stage']);
});
