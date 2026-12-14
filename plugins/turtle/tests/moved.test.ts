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

test('forward and back send turtle.moved with their steps, thread and block', () => {
  const thread = startThread();

  runBlock(forward, thread, { steps: 100 });
  runBlock(back, thread, { steps: 30 });

  expect(thread.sent).toMatchObject([
    { name: 'turtle.moved', data: { thread: 1, block: 'block1', kind: 'forward', amount: 100 } },
    { name: 'turtle.moved', data: { thread: 1, block: 'block1', kind: 'back', amount: 30 } },
  ]);
});

test('left and right say how many degrees they turned', () => {
  const thread = startThread();

  runBlock(left, thread, { degrees: 45 });
  runBlock(right, thread, { degrees: 90 });

  expect(movedData(thread)).toMatchObject([
    { thread: 1, block: 'block1', kind: 'left', amount: 45 },
    { thread: 1, block: 'block1', kind: 'right', amount: 90 },
  ]);
});

test('arc says its angle and radius', () => {
  const thread = startThread();

  runBlock(arc, thread, { angle: -90, radius: 50 });

  expect(movedData(thread)).toMatchObject([
    { thread: 1, block: 'block1', kind: 'arc', angle: -90, radius: 50 },
  ]);
});

test('set heading and set xy say the heading and the place they set', () => {
  const thread = startThread();

  runBlock(setHeading, thread, { degrees: 180 });
  runBlock(setXy, thread, { x: 20, y: -40 });

  expect(movedData(thread)).toMatchObject([
    { thread: 1, block: 'block1', kind: 'setHeading', heading: 180 },
    { thread: 1, block: 'block1', kind: 'setXY', x: 20, y: -40 },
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

test('turtle.moved names the block that moved', () => {
  const thread = startThread();

  runBlock(forward, { ...thread, ctx: { ...thread.ctx, block: 'f7' } }, { steps: 10 });

  expect(movedData(thread)).toMatchObject([{ block: 'f7' }]);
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

test('turtle.moved says whether the pen was down', () => {
  const thread = startThread();

  runBlock(forward, thread, { steps: 10 });
  runBlock(penUp, thread);
  runBlock(setXy, thread, { x: 20, y: -40 });

  expect(movedData(thread)).toMatchObject([
    { isPenDown: true },
    { isPenDown: false, to: { x: 20, y: -40, heading: 0 } },
  ]);
});

test('a block that does not move the turtle, and a move through the turtle service, send nothing', () => {
  const thread = startThread();

  runBlock(penUp, thread);
  turtleService.moveTo(thread.ctx, 's1', 50, 50);

  expect(thread.sent).toEqual([]);
});
