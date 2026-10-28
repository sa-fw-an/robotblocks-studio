import { findSpots } from '@rbs/app';
import type { Project, ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { block, withPlug } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';
import { fieldOf, notesPlayed, printedTexts, runStacks } from './music-rhythm-timing';
import { startTestBase } from './test-base';

const PLUGINS = ['logic', 'music', 'sound', 'drums', 'stage'];

// One holder block with one slot, and a loose Value block: may the Value snap into that slot?
async function snapsInto(holder: string, slot: string, value: string): Promise<boolean> {
  const base = await startTestBase(PLUGINS);
  const registry = base.kernel.registry;
  const holderBlock: ProjectBlock = { name: holder };
  const project: Project = {
    ...base.program.read(),
    blocks: { h: holderBlock, v: { name: value } },
    stacks: [
      { top: 'h', x: 0, y: 0 },
      { top: 'v', x: 300, y: 0 },
    ],
  };
  const spots = findSpots(
    project,
    registry,
    { kind: 'existing', block: 'v', justThis: false },
    {
      x: 0,
      y: 0,
    },
  );
  return spots.some((spot) => spot.kind === 'slot' && spot.block === 'h' && spot.slot === slot);
}

// Each slot type, with the blocks v3 lets you plug into it (04 §6.1).
const FITS: { slotType: string; holder: string; slot: string; values: string[] }[] = [
  {
    slotType: 'number',
    holder: 'logic.repeat',
    slot: 'times',
    values: ['logic.number', 'logic.fraction', 'logic.plus', 'logic.divide', 'logic.text'],
  },
  {
    slotType: 'fraction',
    holder: 'logic.divide',
    slot: 'left',
    values: ['logic.number', 'logic.fraction', 'logic.times'],
  },
  {
    slotType: 'text',
    holder: 'logic.comment',
    slot: 'text',
    values: ['logic.text', 'logic.number'],
  },
  { slotType: 'yes-no', holder: 'logic.if', slot: 'test', values: ['logic.yes-no', 'logic.equal'] },
  {
    slotType: 'anything',
    holder: 'logic.print',
    slot: 'value',
    values: ['logic.number', 'logic.text', 'logic.yes-no', 'music.fixed-pitch'],
  },
  {
    slotType: 'music.note-value',
    holder: 'music.note',
    slot: 'value',
    values: ['logic.number', 'logic.fraction', 'logic.divide', 'music.fixed-note-value'],
  },
  {
    slotType: 'music.pitch',
    holder: 'music.pitch',
    slot: 'pitch',
    values: ['music.fixed-pitch', 'logic.number', 'logic.text'],
  },
  {
    slotType: 'sound.instrument',
    holder: 'music.set-instrument',
    slot: 'instrument',
    values: ['music.fixed-instrument', 'logic.text'],
  },
  {
    slotType: 'drums.drum',
    holder: 'drums.play-drum',
    slot: 'drum',
    values: ['drums.fixed-drum', 'logic.text'],
  },
  {
    slotType: 'stage.color',
    holder: 'stage.set-background',
    slot: 'color',
    values: ['stage.fixed-color', 'logic.number'],
  },
];

for (const { slotType, holder, slot, values } of FITS) {
  test(`a ${slotType} slot takes ${values.join(', ')}`, async () => {
    for (const value of values) expect(await snapsInto(holder, slot, value)).toBe(true);
  });
}

test('a yes/no slot does not take a number block', async () => {
  expect(await snapsInto('logic.if', 'test', 'logic.number')).toBe(false);
});

function noteWithValue(value: TestBlock): TestBlock {
  const pitch = block('music.pitch', { pitch: { name: 'sol', octave: 4 } });
  return withPlug(block('music.note', { value: '1' }, [pitch]), 'value', value);
}

test('a note value read from a number, a fraction, a maths block or a note value block plays that long', async () => {
  const { messages } = await runStacks([
    [
      noteWithValue(block('logic.number', { value: 0.5 })),
      noteWithValue(block('logic.fraction', { value: '1/3' })),
      noteWithValue(block('logic.divide', { left: 1, right: 8 })),
      noteWithValue(block('music.fixed-note-value', { value: '1/4' })),
    ],
  ]);

  const noteValues = notesPlayed(messages).map((note) => fieldOf(note, 'noteValue'));
  expect(noteValues).toEqual(['1/2', '1/3', '1/8', '1/4']);
});

test('a pitch read from a pitch block, a text block or a number block (a scale degree) plays that pitch', async () => {
  const note = (pitch: TestBlock) =>
    block('music.note', { value: '1/4' }, [withPlug(block('music.pitch'), 'pitch', pitch)]);
  const { messages } = await runStacks([
    [
      note(block('music.fixed-pitch', { value: { name: 'mi', octave: 4 } })),
      note(block('logic.text', { value: 'C4' })),
      note(block('logic.number', { value: 5 })),
    ],
  ]);

  expect(notesPlayed(messages)).toMatchObject([
    { pitches: ['mi 4'] },
    { pitches: ['C 4'] },
    { pitches: ['G 4'] },
  ]);
});

test('an instrument read from an instrument block is the one that plays', async () => {
  const pitch = block('music.pitch', { pitch: { name: 'sol', octave: 4 } });
  const setInstrument = withPlug(
    block('music.set-instrument', {}, [block('music.note', { value: '1/4' }, [pitch])]),
    'instrument',
    block('music.fixed-instrument', { value: 'sound.guitar' }),
  );
  const { messages } = await runStacks([[setInstrument]]);

  expect(notesPlayed(messages)).toMatchObject([{ instrument: 'sound.guitar' }]);
});

test('print reads a number block, a text block and a yes/no block', async () => {
  const print = (value: TestBlock) => withPlug(block('logic.print'), 'value', value);
  const { messages } = await runStacks([
    [
      print(block('logic.number', { value: 7 })),
      print(block('logic.text', { value: 'hi' })),
      print(block('logic.yes-no', { value: true })),
    ],
  ]);

  expect(printedTexts(messages)).toEqual(['7', 'hi', 'yes']);
});
