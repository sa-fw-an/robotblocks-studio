import { expect, test } from 'vitest';
import { runMusicText } from './music-base';
import { block, noteOf, projectText, withPlug } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';

const HUGE = 1e308;

// A note before and after, since a silly length often only stops the block after it.
async function errorsAround(silly: TestBlock) {
  const { errors } = await runMusicText(
    projectText([[noteOf('1/4'), silly, noteOf('1/4'), noteOf('1/4')]]),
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

test.each(HUGE_LENGTHS)('a huge length in %s says it is too big', async (_name, silly) => {
  expect(await errorsAround(silly)).toMatchObject([{ code: 'tooBig', params: { value: HUGE } }]);
});

test.each([
  [0, 'tooSmall'],
  [1e-9, 'tooSmall'],
  [2.5, 'needsWhole'],
])('a saved meter of %s beats stops at the set meter block', async (beats, code) => {
  const errors = await errorsAround(block('music.set-meter', { beats }));

  expect(errors).toMatchObject([{ code, params: { value: beats } }]);
});
