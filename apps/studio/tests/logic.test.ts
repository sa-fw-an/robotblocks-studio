import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import {
  openProject,
  printedLines,
  readTestFile,
  startTestBase,
  startWithProject,
} from './test-base';

const TICK_SECONDS = 0.025;
const TICKS_IN_THREE_SECONDS = 120;

async function runProjectFile(fileName: string) {
  const base = await startWithProject(fileName);
  return runHeadless(base.runParts, { seed: 1 });
}

test('Recursion past the depth limit stops only that stack, with a friendly error', async () => {
  const result = await runProjectFile('deep-action.json');

  expect(result.errors).toMatchObject([{ data: { code: 'tooDeep' } }]);
  expect(printedLines(result.messages)).toEqual(['still here']);
});

test('an action that calls itself as its last block repeats past the depth limit', async () => {
  const result = await runHeadless((await startWithProject('endless-action.json')).runParts, {
    seed: 1,
    maxTime: 5,
  });

  expect(result.errors).toEqual([]);
  expect(result.endReason).toBe('timeLimit');
});

test('Stop ends an action that calls itself as its last block', async () => {
  const base = await startWithProject('endless-action.json');
  await base.engine.play(1);
  for (let tick = 0; tick < TICKS_IN_THREE_SECONDS; tick++) base.clock.advance(TICK_SECONDS);
  const statusBeforeStop = base.engine.status();

  base.engine.stop();

  expect([statusBeforeStop, base.engine.status()]).toEqual(['running', 'stopped']);
});

test('broadcast and wait to yourself restarts your own thread, so the wait is gone with it', async () => {
  const result = await runProjectFile('wait-for-myself.json');

  expect(result.errors).toEqual([]);
  expect(printedLines(result.messages)).toEqual(['3']);
});

test('variables start at their starting value in every headless run', async () => {
  const base = await startWithProject('score.json');
  const first = await runHeadless(base.runParts, { seed: 1 });
  const second = await runHeadless(base.runParts, { seed: 1 });

  expect([...printedLines(first.messages), ...printedLines(second.messages)]).toEqual(['1', '1']);
});

test('listen runs its action as the turtle of the stack that listened', async () => {
  const base = await startTestBase(['logic', 'stage', 'turtle']);
  openProject(base, readTestFile('projects/listen-turtle.json'));

  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(result.errors).toEqual([]);
  expect(printedLines(result.messages)).toEqual(['100']);
});

test('a listen hears a broadcast sent at the same moment by a stack that ran first', async () => {
  const base = await startTestBase(['logic', 'stage', 'turtle']);
  openProject(base, readTestFile('projects/listen-same-time.json'));

  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(printedLines(result.messages)).toEqual(['100']);
});

test('gcd and keep-between work together in a running project', async () => {
  const result = await runProjectFile('number-blocks.json');

  expect(result.errors).toEqual([]);
  expect(printedLines(result.messages)).toEqual(['5', '6']);
});
