import { expect, test } from 'vitest';
import type { StagePictureService } from '../../../plugins/stage/services';
import { runMusicText } from './music-base';
import { block, noteOf, projectText, withPlug } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';
import { expectExactNotes, printedTexts, printTimes, runStacks } from './music-rhythm-timing';
import { openProject, runLive, startTestBase } from './test-base';

/** A print of what this measuring Value gives for the blocks inside it. */
function printMeasured(valueBlock: string, inside: TestBlock[]): TestBlock {
  return withPlug(block('logic.print'), 'value', block(valueBlock, {}, inside));
}

function pitch(name: string, octave: number): TestBlock {
  return block('music.pitch', { pitch: { name, octave } });
}

const RIFF = [
  noteOf('1/4'),
  noteOf('1/8'),
  block('music.note', { value: '1/8' }, [block('music.rest')]),
];
const SOL_TO_DO = [pitch('sol', 4), pitch('do', 5)];

test.each([
  ['music.note-count-inside', RIFF, '3'],
  ['music.note-values-sum-inside', RIFF, '0.5'],
  ['music.measure-semitones-inside', SOL_TO_DO, '5'],
  ['music.measure-scalar-inside', SOL_TO_DO, '3'],
])('%s measures its mouth without playing it or taking time', async (name, inside, printed) => {
  const { messages, bookings } = await runStacks([[printMeasured(name, inside)]]);

  expect(printedTexts(messages)).toEqual([printed]);
  expect(printTimes(messages)).toEqual([0]);
  expect(bookings.notes).toEqual([]);
});

test('an empty mouth counts 0 notes, lasting 0', async () => {
  const { messages } = await runStacks([
    [
      printMeasured('music.note-count-inside', []),
      printMeasured('music.note-values-sum-inside', []),
    ],
  ]);

  expect(printedTexts(messages)).toEqual(['0', '0']);
});

test('notes a tie joins inside count as the one note they sound as', async () => {
  const tied = [block('music.tie', {}, [noteOf('1/4'), noteOf('1/4')]), noteOf('1/4')];

  const { messages } = await runStacks([[printMeasured('music.note-count-inside', tied)]]);

  expect(printedTexts(messages)).toEqual(['2']);
});

test('pitches in notes are measured too, only the first two, and down is less than 0', async () => {
  const notes = [noteOf('1/4', 'sol', 4), noteOf('1/4', 'mi', 4), noteOf('1/4', 'do', 6)];

  const { messages } = await runStacks([[printMeasured('music.measure-semitones-inside', notes)]]);

  expect(printedTexts(messages)).toEqual(['-3']);
});

test('a key set inside decides the scale steps inside, and not the notes after', async () => {
  const inside = [block('music.set-key', { tonic: 'C', mode: 'chromatic' }), ...SOL_TO_DO];

  const { messages } = await runStacks([
    [
      printMeasured('music.measure-scalar-inside', inside),
      printMeasured('music.measure-scalar-inside', SOL_TO_DO),
    ],
  ]);

  expect(printedTexts(messages)).toEqual(['5', '3']);
});

test('one pitch inside is not enough to measure, and turns the block red', async () => {
  const project = projectText([
    [printMeasured('music.measure-semitones-inside', [pitch('sol', 4)])],
  ]);

  const result = await runMusicText(project);

  expect(result.errors).toMatchObject([{ data: { code: 'needsTwoPitches' } }]);
});

test('the tempo and boxes changed inside are as before for the blocks after', async () => {
  const inside = [
    block('music.set-tempo', { bpm: 30, 'beat-value': '1/4' }),
    block('logic.change-by', { name: 'count', by: 5 }),
    block('logic.print', { value: 'inside' }),
    noteOf('1/2'),
  ];

  const { messages } = await runStacks([
    [
      block('logic.set', { name: 'count', value: 1 }),
      printMeasured('music.note-count-inside', inside),
      withPlug(block('logic.print'), 'value', block('logic.get', { name: 'count' })),
      noteOf('1/4'),
      noteOf('1/4'),
    ],
  ]);

  expect(printedTexts(messages)).toEqual(['1', '1']);
  expectExactNotes(messages, ['1/4', '1/4']);
});

test('a note whose value is measured keeps its own pitch and length', async () => {
  const measured = withPlug(
    noteOf('1/4'),
    'value',
    block('music.note-values-sum-inside', {}, RIFF),
  );

  const { messages, bookings } = await runStacks([[measured]]);

  expectExactNotes(messages, ['1/2']);
  expect(bookings.notes).toHaveLength(1);
});

test('a turtle inside draws nothing and stays where it is, while playing', async () => {
  const inside = [
    block('turtle.forward', { steps: 100 }),
    block('turtle.set-hue', { hue: 70 }),
    block('music.note', { value: '1/4' }, [block('turtle.forward', { steps: 50 })]),
  ];
  const base = await startTestBase(['logic', 'stage', 'turtle', 'sound', 'music']);
  openProject(base, projectText([[printMeasured('music.note-count-inside', inside)]]));

  await runLive(base);
  base.engine.showDueDrawings();

  const stage = base.kernel.apiFor('turtle').services.get<StagePictureService>('stage.picture');
  const picture = stage.pictureNow();
  expect(base.errors).toEqual([]);
  expect(picture.drawings).toEqual([]);
  expect(picture.sprites.map(({ sprite }) => sprite.at)).toEqual([{ x: 0, y: 0 }]);
});

const printRandom = withPlug(
  block('logic.print'),
  'value',
  block('logic.random', { from: 1, to: 1000 }),
);

test('random numbers used inside leave the ones after as they were', async () => {
  const plain = await runStacks([[printRandom, printRandom]]);
  const measured = await runStacks([
    [printMeasured('music.note-count-inside', [printRandom]), printRandom, printRandom],
  ]);

  expect(printedTexts(measured.messages).slice(1)).toEqual(printedTexts(plain.messages));
});

test('measuring again and again meets the loop guard, so the page can breathe', async () => {
  const twentyNotes = block('logic.repeat', { times: 20 }, [noteOf('1/4')]);
  const measure = withPlug(
    block('logic.set', { name: 'count' }),
    'value',
    block('music.note-count-inside', {}, [twentyNotes]),
  );

  const { messages } = await runStacks([
    [block('logic.repeat', { times: 1000 }, [measure]), block('logic.print', { value: 'done' })],
  ]);

  expect(printTimes(messages)[0]).toBeGreaterThan(0);
});

test('scrolling inside moves the edges only inside', async () => {
  const printRight = withPlug(block('logic.print'), 'value', block('stage.right'));
  const scroll = block('stage.scroll', { x: 100, y: 0 });
  const base = await startTestBase(['logic', 'stage', 'sound', 'music']);
  const timesRight = withPlug(
    block('logic.repeat', {}, [noteOf('1/4')]),
    'times',
    block('stage.right'),
  );
  const chain = [
    scroll,
    printRight,
    printMeasured('music.note-count-inside', [timesRight, scroll]),
    printRight,
  ];
  openProject(base, projectText([chain]));

  const { messages } = await base.engine.render(base.program, { seed: 1 });

  const [right, countedInside, rightAfter] = printedTexts(messages);
  expect(countedInside).toBe(right);
  expect(rightAfter).toBe(right);
});

test('half a semitone counts as a half', async () => {
  const raised = block('music.transpose', { semitones: 0.5 }, [pitch('sol', 4)]);
  const { messages } = await runStacks([
    [printMeasured('music.measure-semitones-inside', [pitch('sol', 4), raised])],
  ]);

  expect(printedTexts(messages)).toEqual(['0.5']);
});

test('an interval is measured inside define mode too', async () => {
  const pitchNumber = withPlug(
    block('music.pitch-number'),
    'number',
    block('music.measure-semitones-inside', {}, SOL_TO_DO),
  );
  const mode = block('music.define-mode', { name: 'mine' }, [pitchNumber]);

  expect((await runMusicText(projectText([[mode]]))).errors).toEqual([]);
});
