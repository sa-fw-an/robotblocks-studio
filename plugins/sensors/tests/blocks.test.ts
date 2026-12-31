import { expect, test } from 'vitest';
import type { TurtleService } from '../../turtle/services';
import answerBlock from '../blocks/answer';
import askBlock from '../blocks/ask';
import keyBlock from '../blocks/key';
import keyCodeBlock from '../blocks/key-code';
import mouseDownBlock from '../blocks/mouse-down';
import mouseXBlock from '../blocks/mouse-x';
import mouseYBlock from '../blocks/mouse-y';
import pixelBlueBlock from '../blocks/pixel-blue';
import pixelColorBlock from '../blocks/pixel-color';
import pixelGreenBlock from '../blocks/pixel-green';
import pixelRedBlock from '../blocks/pixel-red';
import timeBlock from '../blocks/time';
import { answerQuestion, findSensorState, firstQuestion, keepQuestions } from '../sensor-state';
import { makeFakeCtx, runBlock } from './fake-ctx';
import { startSensors } from './start-sensors';

const HOME = { x: 0, y: 0 };

async function startBlocks(threadMemory = {}, turtle?: TurtleFacts) {
  const world = await startSensors();
  await world.prepare(false);
  const services = {
    sensors: world.sensors,
    ...(turtle === undefined ? {} : { turtle }),
  };
  return { ...world, ctx: makeFakeCtx(services, threadMemory) };
}

// The turtle plugin as pixel colour asks it: the stack a thread drives, and where that turtle is.
type TurtleFacts = Pick<TurtleService, 'drivenStack' | 'read'>;

test('key gives the last key pressed, and empty text before any', async () => {
  const world = await startBlocks();
  expect(runBlock(keyBlock, world.ctx)).toBe('');

  await world.pressKey('ArrowUp');

  expect(runBlock(keyBlock, world.ctx)).toBe('ArrowUp');
  expect(runBlock(keyBlock, world.ctx)).toBe('ArrowUp');
});

test('key code gives the code once, then 0 until the next key', async () => {
  const world = await startBlocks();

  await world.pressKey('ArrowLeft');

  expect(runBlock(keyCodeBlock, world.ctx)).toBe(37);
  expect(runBlock(keyCodeBlock, world.ctx)).toBe(0);
});

test('cursor x, cursor y and mouse button read the pointer, and are 0, 0 and up with it off the stage', async () => {
  const world = await startBlocks();
  const readPointer = () =>
    [mouseXBlock, mouseYBlock, mouseDownBlock].map((block) => runBlock(block, world.ctx));
  expect(readPointer()).toEqual([0, 0, false]);
  world.stage.pointer = { at: { x: 120, y: -30 }, isDown: true };
  expect(readPointer()).toEqual([120, -30, true]);
});

test('time gives the thread’s run time in seconds', async () => {
  const world = await startBlocks();

  expect(runBlock(timeBlock, world.ctx)).toBe(2.5);
});

test('pixel colour gives the hue under the thread’s turtle', async () => {
  const world = await startBlocks();
  world.stage.color = { hue: 70, shade: 50, grey: 100 };

  expect(runBlock(pixelColorBlock, world.ctx)).toBe(70);
});

test('pixel colour in an action run for a stack reads under that stack’s turtle', async () => {
  const world = await startBlocks(
    {},
    {
      drivenStack: (ctx) => ctx.thread.home,
      read: (_ctx, stack) => ({
        ...(stack === 's1' ? { x: 100, y: 50 } : HOME),
        heading: 0,
        hue: 0,
      }),
    },
  );
  const actionCtx = { ...world.ctx, thread: { ...world.ctx.thread, stack: 'e1', home: 's1' } };

  runBlock(pixelColorBlock, actionCtx);

  expect(world.stage.readAt).toEqual([{ x: 100, y: 50 }]);
});

test('pixel red, green and blue give each part of the colour under the turtle, from 0 to 100', async () => {
  const world = await startBlocks();

  expect(runBlock(pixelRedBlock, world.ctx)).toBe(100);
  expect(runBlock(pixelGreenBlock, world.ctx)).toBe(50);
  expect(runBlock(pixelBlueBlock, world.ctx)).toBe(0);
  expect(world.stage.readAt).toEqual([HOME, HOME, HOME]);
});

test.each([
  ['12', 12],
  ['yes', 'yes'],
])(
  'ask waits, then answer gives the typed %s, as a number when it reads as one',
  async (typed, answer) => {
    const world = await startBlocks({ answer: 0 });
    const state = findSensorState(world.api);
    let shownQuestion = '';
    runBlock(askBlock, world.ctx, { question: 'How many?' }, () => {
      const question = firstQuestion(state);
      if (question === undefined) return;
      shownQuestion = question.text;
      answerQuestion(state, question.id, typed);
    });
    expect(shownQuestion).toBe('How many?');
    expect(runBlock(answerBlock, world.ctx)).toBe(answer);
    expect(firstQuestion(state)).toBeUndefined();
  },
);

test('Stop takes the waiting questions away', async () => {
  const world = await startBlocks();
  const state = findSensorState(world.api);
  world.sensors.ask('Name?');

  world.pressStop();

  expect(firstQuestion(state)).toBeUndefined();
});

test('a headless render gets no key, no pointer, and the answer 0 at once', async () => {
  const world = await startBlocks({ answer: 0 });
  await world.pressKey('a');
  world.stage.pointer = { at: { x: 5, y: 5 }, isDown: true };
  await world.prepare(true);
  world.render.isOn = true;

  runBlock(askBlock, world.ctx, { question: 'Name?' });

  expect(runBlock(keyBlock, world.ctx)).toBe('');
  expect(runBlock(keyCodeBlock, world.ctx)).toBe(0);
  expect(runBlock(mouseXBlock, world.ctx)).toBe(0);
  expect(runBlock(pixelColorBlock, world.ctx)).toBe(0);
  expect(runBlock(pixelRedBlock, world.ctx)).toBe(0);
  expect(runBlock(answerBlock, world.ctx)).toBe(0);
});

test('a live run still reads the key and the pointer while a render gets ready', async () => {
  const world = await startBlocks();
  await world.pressKey('a');
  world.stage.pointer = { at: { x: 5, y: 5 }, isDown: true };

  await world.prepare(true);

  expect(runBlock(keyBlock, world.ctx)).toBe('a');
  expect(runBlock(mouseXBlock, world.ctx)).toBe(5);
});

test('a key pressed during a live run is still there after a render asks for one', async () => {
  const world = await startBlocks();
  await world.pressKey('a');

  world.render.isOn = true;
  expect(runBlock(keyCodeBlock, world.ctx)).toBe(0);
  world.render.isOn = false;

  expect(runBlock(keyCodeBlock, world.ctx)).toBe(65);
});

test('a run on its way to a later block asks nothing, and the answer is 0', async () => {
  const world = await startBlocks({ answer: 0 });
  world.unheard.isOn = true;

  runBlock(askBlock, world.ctx, { question: 'Name?' });

  expect(firstQuestion(findSensorState(world.api))).toBeUndefined();
  expect(runBlock(answerBlock, world.ctx)).toBe(0);
});

test('a loop asks a question once: it stays until answered, and later passes use the answer', async () => {
  const { sensors, api } = await startBlocks();
  const state = findSensorState(api);
  const first = sensors.ask('Name?');

  keepQuestions(state);
  expect(sensors.ask('Name?')).toBe(first);
  expect(state.questions).toHaveLength(1);
  answerQuestion(state, first, 'Ada');
  keepQuestions(state);

  expect(sensors.answerOf(sensors.ask('Name?'))).toBe('Ada');
  expect(firstQuestion(state)).toBeUndefined();
});

test('a question an edit took out of the loop goes away', async () => {
  const { sensors, api } = await startBlocks();
  const state = findSensorState(api);
  sensors.ask('Name?');

  keepQuestions(state);
  keepQuestions(state);

  expect(firstQuestion(state)).toBeUndefined();
});
