import { expect, test } from 'vitest';
import clear from '../blocks/clear';
import fill from '../blocks/fill';
import forward from '../blocks/forward';
import hollowLine from '../blocks/hollow-line';
import penDown from '../blocks/pen-down';
import penSizeValue from '../blocks/pen-size';
import penUp from '../blocks/pen-up';
import right from '../blocks/right';
import setPenSize from '../blocks/set-pen-size';
import wrap from '../blocks/wrap';
import yValue from '../blocks/y';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import type { FakeThread } from './fake-ctx';
import { drawingsOn } from './fake-stage';

function drawTriangle(thread: FakeThread): void {
  for (let side = 0; side < 3; side++) {
    runBlock(forward, thread, { steps: 100 });
    runBlock(right, thread, { degrees: 120 });
  }
}

test('fill books the shape drawn inside it, after its lines, at the run time it ends', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);
  thread.insideMouth = () => {
    drawTriangle(thread);
    thread.now = 2;
  };

  runBlock(fill, thread);

  const last = run.stage.bookings.at(-1);
  expect(last).toMatchObject({ at: 2, kind: 'draw', drawing: { kind: 'fill', translucency: 0 } });
  expect(last?.kind === 'draw' && last.drawing.kind === 'fill' && last.drawing.parts).toEqual([
    expect.any(Array),
  ]);
});

test('fill around an open shape sends the corners as drawn; the stage closes it', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);
  thread.insideMouth = () => {
    runBlock(forward, thread, { steps: 100 });
    runBlock(right, thread, { degrees: 90 });
    runBlock(forward, thread, { steps: 100 });
  };

  runBlock(fill, thread);

  const filled = drawingsOn(run.stage).find((drawing) => drawing.kind === 'fill');
  expect(filled?.kind === 'fill' && filled.parts[0]?.length).toBe(3);
});

test('fill with the pen lifted between two shapes fills them as two parts, not joined', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);
  thread.insideMouth = () => {
    drawTriangle(thread);
    runBlock(penUp, thread);
    runBlock(forward, thread, { steps: 50 });
    runBlock(penDown, thread);
    drawTriangle(thread);
  };

  runBlock(fill, thread);

  const filled = drawingsOn(run.stage).find((drawing) => drawing.kind === 'fill');
  expect(filled?.kind === 'fill' && filled.parts.map((part) => part.length)).toEqual([4, 4]);
});

test('fill or hollow line with the pen up: nothing is drawn, no error', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);
  runBlock(penUp, thread);
  thread.insideMouth = () => {
    drawTriangle(thread);
  };

  runBlock(fill, thread);
  runBlock(hollowLine, thread);

  expect(drawingsOn(run.stage)).toEqual([]);
});

test('fill, hollow line and wrap pass a signal from inside up to the block around them', () => {
  const thread = makeFakeThread(makeFakeRun());
  thread.mouthSignal = 'break';

  const signals = [fill, hollowLine, wrap].map((block) => runBlock(block, thread, { mode: 'on' }));

  expect(signals).toEqual(['break', 'break', 'break']);
});

test('hollow line draws the outline of a thick line with a thin pen', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);
  runBlock(setPenSize, thread, { size: 10 });
  thread.insideMouth = () => runBlock(forward, thread, { steps: 100 });

  runBlock(hollowLine, thread);

  expect(drawingsOn(run.stage)).toEqual([
    {
      kind: 'line',
      points: [
        { x: 5, y: 0 },
        { x: 5, y: 100 },
        { x: -5, y: 100 },
        { x: -5, y: 0 },
        { x: 5, y: 0 },
      ],
      pen: { color: { hue: 0, shade: 50, grey: 100 }, size: 1, translucency: 0 },
      owner: 's1',
    },
  ]);
});

test('lines after a hollow line are solid again', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);
  runBlock(hollowLine, thread);

  runBlock(forward, thread, { steps: 10 });

  expect(drawingsOn(run.stage)).toMatchObject([{ kind: 'line', pen: { size: 5 } }]);
});

test("every drawing names its turtle's stack, so clear takes away only that turtle's drawing", () => {
  const run = makeFakeRun();
  runBlock(forward, makeFakeThread(run, 's1'), { steps: 100 });
  runBlock(forward, makeFakeThread(run, 's2'), { steps: 50 });

  expect(drawingsOn(run.stage).map((drawing) => drawing.owner)).toEqual(['s1', 's2']);
});

test('clear books a clear and sends the turtle home with a fresh pen', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);
  runBlock(forward, thread, { steps: 100 });
  runBlock(setPenSize, thread, { size: 20 });

  runBlock(clear, thread);

  expect(drawingsOn(run.stage).at(-1)).toEqual({ kind: 'clear', owner: 's1' });
  expect(runBlock(yValue, thread)).toBe(0);
  expect(runBlock(penSizeValue, thread)).toBe(5);
});

test('a fill inside a fill adds to the outer shape, which is filled once', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);
  thread.insideMouth = () => {
    thread.insideMouth = () => {
      drawTriangle(thread);
    };
    runBlock(fill, thread);
  };

  runBlock(fill, thread);

  expect(drawingsOn(run.stage).filter((drawing) => drawing.kind === 'fill')).toHaveLength(1);
});
