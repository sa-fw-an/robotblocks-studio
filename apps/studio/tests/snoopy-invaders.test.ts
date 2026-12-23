import { expect, test } from 'vitest';
import { readExampleFile, runExample } from './example-base';

// The ball's stack top block, so its turtle's sprite is `turtle.b36`.
const BALL_SPRITE = 'turtle.b36';
// No key is pressed, so the ball is never in play. One pass of its loop moves it up 10, and back to
// its corner if it left the stage or met a Snoopy. Its setup at run time 0 is left out.
const MOST_MOVES_IN_ONE_PASS = 3;

// Moves booked for the same run time show in one screen frame, so only the last of them is seen.
test('Snoopy invaders moves its ball a little at a time, so each step shows', async () => {
  const run = await runExample(readExampleFile('snoopy-invaders.json'));

  const movesAtEachTime = new Map<number, number>();
  for (const show of run.spriteShows.filter((each) => each.id === BALL_SPRITE && each.at > 0)) {
    movesAtEachTime.set(show.at, (movesAtEachTime.get(show.at) ?? 0) + 1);
  }
  expect(movesAtEachTime.size).toBeGreaterThan(0);
  expect(Math.max(...movesAtEachTime.values())).toBeLessThanOrEqual(MOST_MOVES_IN_ONE_PASS);
}, 120_000);
