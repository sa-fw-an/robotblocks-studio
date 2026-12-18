import { expect, test } from 'vitest';
import type { StagePoint, StagePointerEvent, StagePointerService, StageSprite } from '../services';
import { findPointer, leavePointer, movePointer, pressPointer } from '../stage-pointer';
import { startStageWorld } from './stage-world';

const TURTLE: StageSprite = {
  image: 'turtle.svg',
  at: { x: 100, y: 0 },
  heading: 0,
  size: 40,
  layer: 'actor',
};

async function startWithDraggableTurtle() {
  const world = await startStageWorld();
  world.service.showSprite(0, 'turtle.s1', TURTLE);
  world.showBooked();
  const pointerService = world.api.services.get<StagePointerService>('stage.pointer');
  const rules = { isDraggable: true };
  const dropped: { sprite: string; at: StagePoint }[] = [];
  pointerService.letDrag(
    (sprite) => sprite === 'turtle.s1' && rules.isDraggable,
    (sprite, at) => dropped.push({ sprite, at }),
  );
  const heard: StagePointerEvent[] = [];
  pointerService.listen((event) => heard.push(event));
  const cursors: string[] = [];
  const pointer = findPointer(world.api);
  pointer.showCursor = (cursor) => cursors.push(cursor);
  return { ...world, pointer, pointerService, rules, heard, cursors, dropped };
}

type World = Awaited<ReturnType<typeof startWithDraggableTurtle>>;

function press(world: World, x: number, y: number, isDown: boolean) {
  pressPointer(world.pointer, world.stage.picture, { x, y }, isDown);
}

function move(world: World, x: number, y: number) {
  movePointer(world.pointer, world.stage.picture, { x, y });
}

test('dragging a sprite moves its picture with the pointer, keeping where it was grabbed', async () => {
  const world = await startWithDraggableTurtle();

  press(world, 110, 5, true);
  move(world, 210, 105);

  expect(world.stage.picture.sprites.get('turtle.s1')?.at).toEqual({ x: 200, y: 100 });
});

test('a drag is not a click', async () => {
  const world = await startWithDraggableTurtle();

  press(world, 100, 0, true);
  move(world, 200, 0);
  press(world, 200, 0, false);

  expect(world.heard.map((event) => event.kind)).not.toContain('click');
});

test('a small wobble while pressing moves nothing and is still a click', async () => {
  const world = await startWithDraggableTurtle();

  press(world, 100, 0, true);
  move(world, 103, 2);
  press(world, 103, 2, false);

  expect(world.stage.picture.sprites.get('turtle.s1')?.at).toEqual(TURTLE.at);
  expect(world.heard.map((event) => event.kind)).toContain('click');
});

test('a sprite its rule says no to does not move', async () => {
  const world = await startWithDraggableTurtle();
  world.rules.isDraggable = false;

  press(world, 100, 0, true);
  move(world, 200, 0);

  expect(world.stage.picture.sprites.get('turtle.s1')?.at).toEqual(TURTLE.at);
});

test('the cursor shows grab over a draggable sprite and grabbing while it moves', async () => {
  const world = await startWithDraggableTurtle();

  move(world, 100, 0);
  press(world, 100, 0, true);
  move(world, 200, 0);
  press(world, 200, 0, false);
  move(world, 0, 0);

  expect(world.cursors).toEqual(['grab', 'grab', 'grabbing', 'grab', '']);
});

test('letting go of a dragged sprite tells its rule where the sprite was dropped', async () => {
  const world = await startWithDraggableTurtle();

  press(world, 110, 5, true);
  move(world, 210, 105);
  press(world, 210, 105, false);

  expect(world.dropped).toEqual([{ sprite: 'turtle.s1', at: { x: 200, y: 100 } }]);
});

test('a tap on a draggable sprite drops nothing', async () => {
  const world = await startWithDraggableTurtle();

  press(world, 100, 0, true);
  press(world, 100, 0, false);

  expect(world.dropped).toEqual([]);
});

test('leaving the stage while dragging drops the sprite where it shows', async () => {
  const world = await startWithDraggableTurtle();

  press(world, 100, 0, true);
  move(world, 150, 0);
  leavePointer(world.pointer, world.stage.picture);

  expect(world.dropped).toEqual([{ sprite: 'turtle.s1', at: { x: 150, y: 0 } }]);
});
