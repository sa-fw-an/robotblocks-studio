import { makeCtxStandIns } from '@rbs/kernel';
import type { BlockCtx, BlockDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import loudnessBlock from '../blocks/loudness';
import pitchHeardBlock from '../blocks/pitch-heard';
import { makeFakeMic, startMic } from './start-mic';

const HEARD = { loudness: 42, hz: 440.4 };
const USES_MIC = { b1: { name: 'mic.loudness' } };

// The mic blocks use only `ctx.service`, so the rest of the ctx is stand-ins.
function runWithMic(block: BlockDefinition, mic: object): unknown {
  const ctx: BlockCtx = { ...makeCtxStandIns(), service: () => mic as never };
  if (block.shape !== 'value') throw new Error(`${block.name} is not a value block`);
  return block.run(ctx, {});
}

test('loudness gives what the microphone hears, 0 to 100', () => {
  const { mic } = makeFakeMic(true, HEARD);

  expect(runWithMic(loudnessBlock, mic)).toBe(42);
});

test('pitch heard gives the pitch in whole hertz', () => {
  const { mic } = makeFakeMic(true, HEARD);

  expect(runWithMic(pitchHeardBlock, mic)).toBe(440);
});

test('Play asks for the microphone when the project uses a mic block', async () => {
  const { mic, events } = makeFakeMic(true, HEARD);
  const world = await startMic(mic, USES_MIC);

  await world.prepare(false);

  expect(events).toEqual(['open']);
});

test('a project without mic blocks never asks', async () => {
  const { mic, events } = makeFakeMic(true, HEARD);
  const world = await startMic(mic, { b1: { name: 'logic.start' } });

  await world.prepare(false);

  expect(events).toEqual([]);
});

test('"A headless run must not ask for a device": a headless run never asks', async () => {
  const { mic, events } = makeFakeMic(true, HEARD);
  const world = await startMic(mic, USES_MIC);

  await world.prepare(true);

  expect(events).toEqual([]);
});

test('a refused microphone gives one warning, and the run goes on', async () => {
  const { mic } = makeFakeMic(false, HEARD);
  const world = await startMic(mic, USES_MIC);

  await world.prepare(false);

  expect(world.announced).toEqual(['mic.refused']);
});

test('Stop while the browser still asks for the microphone says nothing was refused', async () => {
  const { mic } = makeFakeMic(false, HEARD);
  const world = await startMic(mic, USES_MIC);

  const prepared = world.prepare(false);
  world.pressStop();
  await prepared;

  expect(world.announced).toEqual([]);
});

test('Stop lets go of the microphone', async () => {
  const { mic, events } = makeFakeMic(true, HEARD);
  const world = await startMic(mic, USES_MIC);
  await world.prepare(false);

  world.pressStop();

  expect(events).toEqual(['open', 'close']);
});

test('"stop() lets go": turning the plugin off lets go of the microphone', async () => {
  const { mic, events } = makeFakeMic(true, HEARD);
  const world = await startMic(mic, USES_MIC);
  await world.prepare(false);

  world.kernel.stopPlugins();

  expect(events).toEqual(['open', 'close']);
});

test('a run that finishes by itself lets go of the microphone', async () => {
  const { mic, events } = makeFakeMic(true, HEARD);
  const world = await startMic(mic, USES_MIC);
  await world.prepare(false);

  world.kernel.messages.send('run.finished', {});
  await Promise.resolve(); // Messages arrive after the current step.

  expect(events).toEqual(['open', 'close']);
});
