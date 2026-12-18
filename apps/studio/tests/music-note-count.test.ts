import { expect, test } from 'vitest';
import { runMusicText } from './music-base';
import { block, noteOf, projectText, withPlug } from './music-rhythm-project';
import { expectExactNotes, printedTexts, printTimes, runStacks } from './music-rhythm-timing';

function printCountOf(valueBlock: string, action: string) {
  return withPlug(block('logic.print'), 'value', block(valueBlock, { action }));
}

const RIFF = [
  noteOf('1/4'),
  noteOf('1/8'),
  block('music.note', { value: '1/8' }, [block('music.rest')]),
];

test('note count gives how many notes the action plays, rests too, without playing them', async () => {
  const { messages, bookings } = await runStacks([[printCountOf('music.note-count', 'riff')]], {
    riff: RIFF,
  });

  expect(printedTexts(messages)).toEqual(['3']);
  expect(bookings.notes).toEqual([]);
});

test('sum note values gives how long the notes of the action last, in whole notes', async () => {
  const { messages } = await runStacks([[printCountOf('music.note-values-sum', 'riff')]], {
    riff: RIFF,
  });

  expect(printedTexts(messages)).toEqual(['0.5']);
  expect(printTimes(messages)).toEqual([0]);
});

test('counting leaves the thread where it was: the next notes play at their own time and tempo', async () => {
  const { messages } = await runStacks(
    [[printCountOf('music.note-count', 'fast'), noteOf('1/4'), noteOf('1/4')]],
    { fast: [block('music.set-tempo', { bpm: 120, 'beat-value': '1/4' }), noteOf('1/2')] },
  );

  expectExactNotes(messages, ['1/4', '1/4']);
});

test('notes a tie joins count as the one note they sound as', async () => {
  const { messages } = await runStacks([[printCountOf('music.note-count', 'tied')]], {
    tied: [block('music.tie', {}, [noteOf('1/4'), noteOf('1/4')]), noteOf('1/4')],
  });

  expect(printedTexts(messages)).toEqual(['2']);
});

test('note count of an action that does not exist turns the block red', async () => {
  const result = await runMusicText(projectText([[printCountOf('music.note-count', 'nothing')]]));

  expect(result.errors).toMatchObject([{ data: { code: 'noAction' } }]);
});
