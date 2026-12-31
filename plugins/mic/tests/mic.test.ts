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

test('loudness gives what the microphone hears, and pitch heard gives whole hertz', () => {
  const { mic } = makeFakeMic(true, HEARD);
  expect(runWithMic(loudnessBlock, mic)).toBe(42);
  expect(runWithMic(pitchHeardBlock, mic)).toBe(440);
});

test('Play asks for the microphone when the project uses a mic block', async () => {
  const { mic, events } = makeFakeMic(true, HEARD);
  const world = await startMic(mic, USES_MIC);

  await world.prepare(false);

  expect(events).toEqual(['open']);
});

test.each([
  ['a project without mic blocks', { b1: { name: 'logic.start' } }, false],
  ['a headless run', USES_MIC, true],
])('%s never asks for the microphone', async (_what, blocks, isHeadless) => {
  const { mic, events } = makeFakeMic(true, HEARD);
  const world = await startMic(mic, blocks);
  await world.prepare(isHeadless);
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

type MicWorld = Awaited<ReturnType<typeof startMic>>;

test.each<[string, (world: MicWorld) => void]>([
  ['Stop', (world) => world.pressStop()],
  [
    'turning the plugin off',
    (world) => {
      world.kernel.stopPlugins();
    },
  ],
  [
    'a run that finishes by itself',
    (world) => {
      world.kernel.messages.send('run.finished', {});
    },
  ],
])('%s lets go of the microphone', async (_how, end) => {
  const { mic, events } = makeFakeMic(true, HEARD);
  const world = await startMic(mic, USES_MIC);
  await world.prepare(false);
  end(world);
  await Promise.resolve(); // Messages arrive after the current step.
  expect(events).toEqual(['open', 'close']);
});
