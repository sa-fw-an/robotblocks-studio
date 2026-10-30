import { expect, test } from 'vitest';
import threadNoteValue from '../blocks/thread-note-value';
import threadNotesPlayed from '../blocks/thread-notes-played';
import threadPitch from '../blocks/thread-pitch';
import { FakeFailure, makeFakeWorld, runBlock } from './fake-ctx';

// Myrtle's stack s2 runs as thread 2, and has played this much so far.
function worldWithMyrtlePlaying() {
  const world = makeFakeWorld(['Yertle', 'Myrtle']);
  world.threads = [{ id: 2, name: 'Myrtle', stack: 's2', home: 's2', time: 0, fields: {} }];
  world.played[2] = {
    pitchNumber: 9,
    wholeNotesPlayed: { top: 3, bottom: 2 },
    noteValue: { top: 1, bottom: 8 },
  };
  return world;
}

test("turtle pitch number, notes played and note value read the named turtle's music", () => {
  const world = worldWithMyrtlePlaying();

  const values = [threadPitch, threadNotesPlayed, threadNoteValue].map((block) =>
    runBlock(block, world, { name: 'Myrtle' }),
  );

  expect(values).toEqual([9, { top: 3, bottom: 2 }, { top: 1, bottom: 8 }]);
});

test("a turtle whose thread isn't running now fails kindly", () => {
  const world = worldWithMyrtlePlaying();
  world.threads = [];

  expect(() => runBlock(threadPitch, world, { name: 'Myrtle' })).toThrow(
    new FakeFailure('notRunning'),
  );
});

test('with the music plugin off, a turtle music block fails kindly', () => {
  const world = worldWithMyrtlePlaying();
  world.isMusicOn = false;

  expect(() => runBlock(threadNotesPlayed, world, { name: 'Myrtle' })).toThrow(
    new FakeFailure('needsMusic'),
  );
});
