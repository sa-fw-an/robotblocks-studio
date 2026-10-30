import type { AnySlotValues, BlockDefinition, PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import whenKeyPressedBlock from '../blocks/when-key-pressed';
import whenTurtleClickedBlock from '../blocks/when-turtle-clicked';
import { keyCodeOf } from '../key-codes';
import { startSensors } from './start-sensors';

const AT = { x: 0, y: 0 };
// A start block named "drum", whose turtle's sprite is `turtle.s1`.
const NAMED_START = { s1: { name: 'logic.start', slots: { name: 'drum' } } };

function matches(block: BlockDefinition, slots: AnySlotValues, data: PlainValue) {
  if (block.shape !== 'start' || typeof block.trigger !== 'object')
    throw new Error('Not a trigger');
  return block.trigger.matches?.(slots, data);
}

test('a key press starts the key trigger with the key', async () => {
  const world = await startSensors();

  await world.pressKey('a');

  expect(world.triggered).toEqual([{ name: 'sensors.keyPressed', data: { key: 'a' } }]);
});

test('"when key pressed" with an empty key runs for any key; else only for its key, in either case', () => {
  expect(matches(whenKeyPressedBlock, { key: '' }, { key: 'x' })).toBe(true);
  expect(matches(whenKeyPressedBlock, { key: 'A' }, { key: 'a' })).toBe(true);
  expect(matches(whenKeyPressedBlock, { key: 'b' }, { key: 'a' })).toBe(false);
});

test('a click on a turtle starts the click trigger with its start block’s name, and the stage click', async () => {
  const world = await startSensors(NAMED_START);

  world.stage.fire({ kind: 'click', at: AT, sprite: 'turtle.s1' });

  expect(world.triggered).toEqual([
    { name: 'sensors.stageClicked', data: {} },
    { name: 'sensors.turtleClicked', data: { turtle: 'drum' }, home: 's1' },
  ]);
});

test('with ensemble on, a clicked turtle goes by its ensemble name, like "Yertle 2" or a set name', async () => {
  const blocks = {
    s1: { name: 'logic.start', slots: { name: 'Yertle' } },
    s2: { name: 'logic.start', slots: { name: 'Yertle' } },
  };
  const world = await startSensors(blocks, { s1: 'Speedy', s2: 'Yertle 2' });

  world.stage.fire({ kind: 'click', at: AT, sprite: 'turtle.s2' });
  world.stage.fire({ kind: 'click', at: AT, sprite: 'turtle.s1' });

  const turtles = world.triggered.filter((trigger) => trigger.name === 'sensors.turtleClicked');
  expect(turtles.map((trigger) => trigger.data)).toEqual([
    { turtle: 'Yertle 2' },
    { turtle: 'Speedy' },
  ]);
  expect(matches(whenTurtleClickedBlock, { turtle: 'Yertle 2' }, { turtle: 'Yertle 2' })).toBe(
    true,
  );
});

test('a turtle event runs its stack as the turtle under the pointer', async () => {
  const world = await startSensors(NAMED_START);

  world.stage.fire({ kind: 'click', at: AT, sprite: 'turtle.s1' });

  const clicked = world.triggered.find((trigger) => trigger.name === 'sensors.turtleClicked');
  expect(clicked?.home).toBe('s1');
});

test('the pointer entering, leaving, pressing and letting go of a turtle start their triggers', async () => {
  const world = await startSensors(NAMED_START);

  for (const kind of ['enterSprite', 'leaveSprite', 'down', 'up'] as const) {
    world.stage.fire({ kind, at: AT, sprite: 'turtle.s1' });
  }

  expect(world.triggered.map((trigger) => trigger.name)).toEqual([
    'sensors.cursorOver',
    'sensors.cursorOut',
    'sensors.cursorDown',
    'sensors.cursorUp',
  ]);
});

test('the pointer on a sprite that is not a turtle starts no turtle trigger', async () => {
  const world = await startSensors();

  world.stage.fire({ kind: 'down', at: AT, sprite: 'media.s1.1' });

  expect(world.triggered).toEqual([]);
});

test('"when turtle clicked" runs for its named turtle, or any turtle when empty', () => {
  expect(matches(whenTurtleClickedBlock, { turtle: 'drum' }, { turtle: 'drum' })).toBe(true);
  expect(matches(whenTurtleClickedBlock, { turtle: '' }, { turtle: 'bell' })).toBe(true);
  expect(matches(whenTurtleClickedBlock, { turtle: 'drum' }, { turtle: 'bell' })).toBe(false);
});

test('keys get the browser’s old key codes', () => {
  expect([keyCodeOf('a'), keyCodeOf('Z'), keyCodeOf('7')]).toEqual([65, 90, 55]);
  expect([keyCodeOf('ArrowLeft'), keyCodeOf('Enter'), keyCodeOf('é')]).toEqual([37, 13, 0]);
});
