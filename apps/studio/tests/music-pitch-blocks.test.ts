import { expect, test } from 'vitest';
import { block, printOf, withPlug } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';
import { notesPlayed, printedTexts, runStacks } from './music-rhythm-timing';

// 33 ÷ 5 is 6.6 and 3 ÷ 2 is 1.5: plugged in, they show how v3 rounds and floors.
function divided(top: number, bottom: number): TestBlock {
  return block('logic.divide', { left: top, right: bottom });
}

function noteWith(pitchBlock: TestBlock): TestBlock {
  return block('music.note', { value: '1/4' }, [pitchBlock]);
}

test('pitch number rounds a plugged fraction, as v3 does: 6.6 plays sol 4', async () => {
  const { messages } = await runStacks([
    [noteWith(withPlug(block('music.pitch-number'), 'number', divided(33, 5)))],
  ]);

  expect(notesPlayed(messages)).toMatchObject([{ pitches: ['sol 4'] }]);
});

test('set octave floors a plugged fraction, as v3 register does: 1.5 is one octave up', async () => {
  const { messages } = await runStacks([
    [
      withPlug(block('music.set-octave'), 'octaves', divided(3, 2)),
      noteWith(block('music.pitch', { pitch: { name: 'sol', octave: 4 } })),
    ],
  ]);

  expect(notesPlayed(messages)).toMatchObject([{ pitches: ['sol 5'] }]);
});

test('print shows a pitch as v3 does, like F♯4, and plus joins it the same way', async () => {
  const joined = withPlug(
    block('logic.plus', { right: ' and' }),
    'left',
    block('music.current-pitch'),
  );
  const { messages } = await runStacks([
    [
      noteWith(block('music.pitch', { pitch: { name: 'fa#', octave: 4 } })),
      printOf('music.current-pitch'),
      withPlug(block('logic.print'), 'value', joined),
    ],
  ]);

  expect(printedTexts(messages)).toEqual(['F♯4', 'F♯4 and']);
});
