import { expect, test } from 'vitest';
import arc from '../blocks/arc';
import back from '../blocks/back';
import bezier from '../blocks/bezier';
import controlPoint1 from '../blocks/control-point-1';
import controlPoint2 from '../blocks/control-point-2';
import forward from '../blocks/forward';
import left from '../blocks/left';
import penUp from '../blocks/pen-up';
import right from '../blocks/right';
import setHeading from '../blocks/set-heading';
import setXy from '../blocks/set-xy';
import { turtleService } from '../turtle-service';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';

function startThread() {
  return makeFakeThread(makeFakeRun());
}

function movedData(thread: ReturnType<typeof startThread>) {
  return thread.sent.map((message) => message.data);
}

test('each move sends turtle.moved with its thread, its block and what the block was given', () => {
  const thread = startThread();
  runBlock(forward, thread, { steps: 100 });
  runBlock(back, thread, { steps: 30 });
  runBlock(left, thread, { degrees: 45 });
  runBlock(right, thread, { degrees: 90 });
  runBlock(arc, thread, { angle: -90, radius: 50 });
  runBlock(setHeading, thread, { degrees: 180 });
  runBlock(penUp, thread);
  runBlock(setXy, thread, { x: 20, y: -40 });
  const from = { thread: 1, block: 'block1', isPenDown: true };
  expect(thread.sent.every((message) => message.name === 'turtle.moved')).toBe(true);
  expect(movedData(thread)).toMatchObject([
    { ...from, kind: 'forward', amount: 100 },
    { ...from, kind: 'back', amount: 30 },
    { ...from, kind: 'left', amount: 45 },
    { ...from, kind: 'right', amount: 90 },
    { ...from, kind: 'arc', angle: -90, radius: 50 },
    { ...from, kind: 'setHeading', heading: 180 },
    { ...from, kind: 'setXY', x: 20, y: -40, isPenDown: false },
  ]);
});

test('bezier says where it went and how long its curve was', () => {
  const thread = startThread();
  runBlock(controlPoint1, thread, { x: 0, y: 30 });
  runBlock(controlPoint2, thread, { x: 0, y: 60 });

  runBlock(bezier, thread, { x: 0, y: 100 });

  const [moved] = movedData(thread);
  expect(moved).toMatchObject({ kind: 'bezier', x: 0, y: 100, to: { x: 0, y: 100 } });
  expect((moved as { length: number }).length).toBeCloseTo(100);
});

test('turtle.moved says where the turtle was and where it went', () => {
  const thread = startThread();

  runBlock(forward, thread, { steps: 100 });
  runBlock(right, thread, { degrees: 90 });

  expect(movedData(thread)).toMatchObject([
    { from: { x: 0, y: 0, heading: 0 }, to: { x: 0, y: 100, heading: 0 } },
    { from: { x: 0, y: 100, heading: 0 }, to: { x: 0, y: 100, heading: 90 } },
  ]);
});

test('a block that does not move the turtle, and a move through the turtle service, send nothing', () => {
  const thread = startThread();

  runBlock(penUp, thread);
  turtleService.moveTo(thread.ctx, 's1', 50, 50);

  expect(thread.sent).toEqual([]);
});
