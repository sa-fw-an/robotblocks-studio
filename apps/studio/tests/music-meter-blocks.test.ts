import { expect, test } from 'vitest';
import { block, noteOf, printOf, times, withPlug } from './music-rhythm-project';
import {
  exactStarts,
  expectExactNotes,
  fieldOf,
  notesPlayed,
  printedTexts,
  printTimes,
  runStacks,
} from './music-rhythm-timing';

// At the setting's 90 quarter notes a minute, one 1/4 beat lasts exactly 2/3 of a second.

const PRINT_ACTION = (word: string) => [block('logic.print', { value: word })];

test('golden timing: a 1/4 pickup puts the first strong beat exactly one beat in', async () => {
  const { messages } = await runStacks(
    [
      [
        block('music.pickup', { length: '1/4' }),
        block('music.on-strong-beat', { beat: 1, action: 'boom' }),
        ...times(6, noteOf('1/4')),
      ],
    ],
    { boom: PRINT_ACTION('boom') },
  );

  expectExactNotes(messages, ['1/4', '1/4', '1/4', '1/4', '1/4', '1/4']);
  expect(printTimes(messages)).toEqual([(1 * 2) / 3, (5 * 2) / 3]);
});

test('golden timing: tempo for plays the notes inside at 120, then the next note goes back to 90', async () => {
  const { messages } = await runStacks([
    [
      block('music.tempo-for', { bpm: 120, 'beat-value': '1/4' }, times(2, noteOf('1/4'))),
      noteOf('1/4'),
      noteOf('1/4'),
    ],
  ]);

  // The last start is worked out from the stretch that began at 1 second, as music does.
  expect(notesPlayed(messages).map((data) => fieldOf(data, 'start'))).toEqual([
    0,
    (1 * 60) / 120,
    (2 * 60) / 120,
    1 + (1 * 60) / 90,
  ]);
});

test('golden timing: on strong beat 2 in 3/4 starts its action at exactly beats 2 and 5', async () => {
  const { messages } = await runStacks(
    [
      [
        block('music.set-meter', { beats: 3, value: '1/4' }),
        block('music.on-strong-beat', { beat: 2, action: 'boom' }),
        ...times(6, noteOf('1/4')),
      ],
    ],
    { boom: PRINT_ACTION('boom') },
  );

  expect(printTimes(messages)).toEqual([(1 * 2) / 3, (4 * 2) / 3]);
});

test('golden timing: on weak beat starts its action at exactly the notes on beats 2, 3 and 4 of a 4/4 bar', async () => {
  const { messages } = await runStacks(
    [[block('music.on-weak-beat', { action: 'tick' }), ...times(4, noteOf('1/4'))]],
    { tick: PRINT_ACTION('tick') },
  );

  expect(printTimes(messages)).toEqual([(1 * 2) / 3, (2 * 2) / 3, (3 * 2) / 3]);
});

test('golden timing: free time keeps every note inside at its exact time', async () => {
  const { messages } = await runStacks([
    [block('music.free-time', {}, [noteOf('1/4'), noteOf('1/8'), noteOf('1/8')]), noteOf('1/4')],
  ]);

  expectExactNotes(messages, ['1/4', '1/8', '1/8', '1/4']);
});

test('golden timing: after one 4/4 bar, a rhythm of bar-count notes plays 2 exact notes', async () => {
  const rhythm = withPlug(
    block('music.rhythm', { value: '1/4' }),
    'count',
    block('music.bar-count'),
  );
  const { messages } = await runStacks([[...times(4, noteOf('1/4')), rhythm]]);

  expectExactNotes(messages, ['1/4', '1/4', '1/4', '1/4', '1/4', '1/4']);
});

test('golden timing: tempo read into a set tempo of 1/8 beats makes the next 1/4 note twice as long', async () => {
  const setTempo = withPlug(
    block('music.set-tempo', { 'beat-value': '1/8' }),
    'bpm',
    block('music.tempo'),
  );
  const { messages } = await runStacks([[noteOf('1/4'), setTempo, noteOf('1/4'), noteOf('1/4')]]);

  expect(notesPlayed(messages).map((data) => fieldOf(data, 'start'))).toEqual([
    0,
    (1 * 2) / 3,
    (1 * 2) / 3 + (1 * 4) / 3,
  ]);
});

test('golden timing: beat factor inside a 1/2 note is 2 beats, and the notes keep exact time', async () => {
  const note = block('music.note', { value: '1/2' }, [
    block('music.pitch', { pitch: { name: 'sol', octave: 4 } }),
    printOf('music.beat-factor'),
  ]);
  const { messages } = await runStacks([[note, noteOf('1/4')]]);

  expectExactNotes(messages, ['1/2', '1/4']);
  expect(printedTexts(messages)).toEqual(['2']);
  expect(printTimes(messages)).toEqual([0]);
});

test('golden timing: current meter reads 3:4 at the exact time after a note', async () => {
  const { messages } = await runStacks([
    [
      block('music.set-meter', { beats: 3, value: '1/4' }),
      noteOf('1/4'),
      printOf('music.current-meter'),
    ],
  ]);

  expect(printedTexts(messages)).toEqual(['3:4']);
  expect(printTimes(messages)).toEqual(exactStarts(['1/4', '1/4']).slice(1));
});

test('golden timing: notes played of 0 prints 0 after a note', async () => {
  const { messages } = await runStacks([
    [
      noteOf('1/4'),
      withPlug(block('logic.print'), 'value', block('music.notes-played', { value: 0 })),
    ],
  ]);

  expect(printedTexts(messages)).toEqual(['0']);
});

test('on every beat starts a helper that reads its owner notes, like a companion turtle', async () => {
  const { messages } = await runStacks(
    [
      [
        block('music.on-every-beat', { action: 'show' }),
        noteOf('1/4', 'la'),
        noteOf('1/4', 'do', 5),
      ],
    ],
    { show: [printOf('music.current-pitch')] },
  );

  expect(printedTexts(messages)).toEqual(['A4', 'C5']);
});

test('on every note runs its action in the same thread, so it reads the note starting', async () => {
  const { messages } = await runStacks(
    [
      [
        block('music.on-every-note', { action: 'show' }),
        noteOf('1/4', 'la'),
        noteOf('1/4', 'do', 5),
      ],
    ],
    { show: [printOf('music.current-pitch')] },
  );

  expect(printedTexts(messages)).toEqual(['A4', 'C5']);
});

test('on every beat finds its action whatever spaces sit between the words, as logic does', async () => {
  const { messages } = await runStacks(
    [[block('music.on-every-beat', { action: 'my song' }), noteOf('1/4', 'la')]],
    { 'my  song': [printOf('music.current-pitch')] },
  );

  expect(printedTexts(messages)).toEqual(['A4']);
});

test.each([
  ['music.on-every-note', {}, [0, 1, 2, 3]],
  ['music.on-strong-beat', { beat: 1 }, [0]],
  ['music.on-weak-beat', {}, [1, 2, 3]],
])('%s plays its action over the note, and the melody keeps its times', async (hook, slots, on) => {
  const { messages } = await runStacks(
    [[block(hook, { ...slots, action: 'tick' }), ...times(4, noteOf('1/4'))]],
    { tick: [noteOf('1/8', 'do', 6)] },
  );

  const played = notesPlayed(messages);
  const startsOf = (noteValue: string) =>
    played
      .filter((data) => fieldOf(data, 'noteValue') === noteValue)
      .map((data) => [fieldOf(data, 'wholeNotesPlayed'), fieldOf(data, 'start')]);
  const melody = exactStarts(['1/4', '1/4', '1/4', '1/4']);
  const expected = melody.map((start, index) => [['0', '1/4', '1/2', '3/4'][index], start]);
  expect(startsOf('1/4')).toEqual(expected);
  expect(startsOf('1/8')).toEqual(on.map((index) => expected[index]));
});
