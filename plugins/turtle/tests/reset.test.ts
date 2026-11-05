import { expect, test } from 'vitest';
import forward from '../blocks/forward';
import contents from '../main';
import info from '../plugin';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import { startTurtle } from './start-turtle';

test('Stop and re-run: turtles go home. Reset takes the old turtles off the stage at run time 0', async () => {
  const { stage, kernel } = await startTurtle();
  const run = makeFakeRun(stage);
  runBlock(forward, makeFakeThread(run, 's1'), { steps: 10 });
  runBlock(forward, makeFakeThread(run, 's2'), { steps: 10 });

  contents.run?.reset?.(kernel.apiFor('turtle'), { isHeadless: false });

  expect(stage.bookings.filter((booking) => booking.kind === 'hideSprite')).toEqual([
    { at: 0, kind: 'hideSprite', id: 'turtle.s1' },
    { at: 0, kind: 'hideSprite', id: 'turtle.s2' },
  ]);
});

test('a second reset has no old turtles left to take off', async () => {
  const { stage, kernel } = await startTurtle();
  runBlock(forward, makeFakeThread(makeFakeRun(stage)), { steps: 10 });
  contents.run?.reset?.(kernel.apiFor('turtle'), { isHeadless: false });
  const bookingsBefore = stage.bookings.length;

  contents.run?.reset?.(kernel.apiFor('turtle'), { isHeadless: false });

  expect(stage.bookings).toHaveLength(bookingsBefore);
});

test('a headless Play takes no turtles off the screen; the next Play with a screen still does', async () => {
  const { stage, kernel } = await startTurtle();
  runBlock(forward, makeFakeThread(makeFakeRun(stage), 's1'), { steps: 10 });
  const hidden = () => stage.bookings.filter((booking) => booking.kind === 'hideSprite');

  contents.run?.reset?.(kernel.apiFor('turtle'), { isHeadless: true });
  expect(hidden()).toEqual([]);
  contents.run?.reset?.(kernel.apiFor('turtle'), { isHeadless: false });

  expect(hidden()).toEqual([{ at: 0, kind: 'hideSprite', id: 'turtle.s1' }]);
});

test('turtle needs only the stage, never music or sound', () => {
  expect(info.needs).toEqual(['stage']);
});
