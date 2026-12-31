import { expect, test } from 'vitest';
import { runMusicText } from './music-base';
import { block, noteOf, projectText, withPlug } from './music-rhythm-project';
import { printedLines } from './test-base';
import type { TestBlock } from './music-rhythm-project';

const HUGE = 1e308;

// A note before and after, since a bad length often only stops the block after it.
async function errorsAround(tested: TestBlock) {
  const { errors } = await runMusicText(
    projectText([[noteOf('1/4'), tested, noteOf('1/4'), noteOf('1/4')]]),
  );
  return errors.map((error) => error.data);
}

const HUGE_LENGTHS: [string, TestBlock][] = [
  ['note', noteOf(HUGE)],
  ['set meter', block('music.set-meter', { value: HUGE })],
  ['pickup', block('music.pickup', { length: HUGE })],
  ['wait beats', block('music.wait-beats', { beats: HUGE })],
  ['tuplet', block('music.tuplet', { value: HUGE }, [noteOf('1/4')])],
  ['rhythm', block('music.rhythm', { value: HUGE })],
  ['neighbour', block('music.neighbour', { value: HUGE }, [noteOf('1/4')])],
  ['semitone neighbour', block('music.semitone-neighbour', { value: HUGE }, [noteOf('1/4')])],
  ['multiply note value', block('music.multiply-note-value', { factor: HUGE }, [noteOf('1/4')])],
  [
    'notes played',
    withPlug(block('logic.print'), 'value', block('music.notes-played', { value: HUGE })),
  ],
];

test('a huge length says it is too big, whichever block has it', async () => {
  for (const [name, tested] of HUGE_LENGTHS) {
    const tooBig = [{ code: 'tooBig', params: { value: HUGE } }];
    expect(await errorsAround(tested), name).toMatchObject(tooBig);
  }
});

test('a saved meter of 0 beats stops at the set meter block', async () => {
  const errors = await errorsAround(block('music.set-meter', { beats: 0 }));

  expect(errors).toMatchObject([{ code: 'tooSmall', params: { value: 0 } }]);
});

test('a saved meter of 2.5 beats plays on, and counts its beats right', async () => {
  const beat = withPlug(block('logic.print'), 'value', block('music.beat-count'));
  const { errors, messages } = await runMusicText(
    projectText([
      [
        block('music.set-meter', { beats: 2.5 }),
        ...[1, 2, 3, 4].flatMap(() => [noteOf('1/4'), beat]),
      ],
    ]),
  );

  expect(errors).toEqual([]);
  // After 3 beats, the second bar is half a beat old.
  expect(printedLines(messages)).toEqual(['2', '3', '1.5', '2.5']);
});
