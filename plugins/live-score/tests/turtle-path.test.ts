import { expect, test } from 'vitest';
import type { TurtleMoved } from '../read-messages';
import { addToPath, fitViewBox, growArea, NO_AREA, NO_PATH, pathLinesOf } from '../turtle-path';

function move(changes: Partial<TurtleMoved>): TurtleMoved {
  return {
    thread: 1,
    at: 0,
    block: 't1',
    kind: 'forward',
    amount: 100,
    from: { x: 0, y: 0, heading: 0 },
    to: { x: 0, y: 100, heading: 0 },
    isPenDown: true,
    ...changes,
  };
}

test('a forward draws a line from where the turtle was to where it went', () => {
  expect(pathLinesOf([move({})])).toEqual([
    {
      points: [
        { x: 0, y: 0 },
        { x: 0, y: 100 },
      ],
      isPenDown: true,
    },
  ]);
});

test('a turn draws nothing, and a pen-up move says its pen was up', () => {
  const turn = move({ kind: 'right', to: { x: 0, y: 0, heading: 90 } });

  expect(pathLinesOf([turn, move({ isPenDown: false })])).toMatchObject([{ isPenDown: false }]);
});

test('an arc of 90 to the right, facing up, curves round to its end', () => {
  const arc = move({ kind: 'arc', angle: 90, radius: 50, to: { x: 50, y: 50, heading: 90 } });

  const points = pathLinesOf([arc])[0]?.points ?? [];

  expect(points.length).toBeGreaterThan(2);
  expect(points.at(-1)?.x).toBeCloseTo(50);
  expect(points.at(-1)?.y).toBeCloseTo(50);
});

test('the view box is a square round the drawing, with y turned over for the screen', () => {
  // A line 100 up: x from 0 to 0 and screen y from -100 to 0, centred in a 120 square.
  expect(fitViewBox(growArea(NO_AREA, pathLinesOf([move({})])))).toBe('-60 -110 120 120');
});

test('a path holds pen-down and pen-up lines apart, with y turned over for the screen', () => {
  const lines = pathLinesOf([move({}), move({ isPenDown: false })]);

  expect(addToPath(NO_PATH, lines)).toEqual({ down: 'M0,0L0,-100', up: 'M0,0L0,-100' });
});

test('an arc with a huge angle has at most 5,000 pieces, so the page never freezes', () => {
  const [line] = pathLinesOf([move({ kind: 'arc', angle: 1e6, radius: 10 })]);

  // One more point than pieces: where the arc starts.
  expect(line?.points).toHaveLength(5001);
});
