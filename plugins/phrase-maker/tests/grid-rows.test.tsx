// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeProject, makeToolProject } from './projects';
import { cell, chooseMore, showPhraseMaker, showWithTurtle } from './show-phrase-maker';

afterEach(cleanup);

// A number box counts when the focus leaves it, as when a person types and moves on.
function typeNumber(name: string, value: string): void {
  const box = screen.getByRole('spinbutton', { name });
  fireEvent.change(box, { target: { value } });
  fireEvent.blur(box);
}

// A row's list is picked by what it shows, as a person picks it. The add-row bar has plain
// Pitch, Drum and Drawing buttons too; a list's name goes on with what it has picked.
function pick(list: string, words: string): void {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${list} .`) }));
  fireEvent.click(screen.getByRole('option', { name: words }));
}

test('Pitch adds a sol 4 row under the last pitch and picks it, and marked cells stay marked', async () => {
  await showPhraseMaker();
  fireEvent.click(cell('snare', 1));

  fireEvent.click(screen.getByRole('button', { name: 'Pitch' }));

  const rows = screen.getAllByRole('rowheader').map((header) => header.textContent);
  expect(rows).toEqual(['ti 4', 'la 4', 'sol 4', 'mi 4', 're 4', 'sol 4', 'snare']);
  expect(screen.getByRole('group', { name: 'Row sol 4' })).toBeTruthy();
  expect(cell('snare', 1).getAttribute('aria-pressed')).toBe('true');
});

test('Drum is offered only when the drums plugin is on', async () => {
  await showPhraseMaker(makeProject(), false);

  expect(screen.queryByRole('button', { name: 'Drum' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Hertz' })).toBeTruthy();
});

test("changing a row's pitch and octave renames the row, keeps its marks and saves the new pitch", async () => {
  const { record } = await showPhraseMaker();
  fireEvent.click(cell('sol 4', 1));
  fireEvent.click(screen.getByRole('button', { name: 'sol 4' }));

  pick('Pitch', 'sol♭ 4');
  typeNumber('Octave', '5');
  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  // Named as it is saved: the stand-in's key, F major, spells this black key sol♭ (G♭).
  expect(cell('sol♭ 5', 1).getAttribute('aria-pressed')).toBe('true');
  const pitches = record.applied[0]?.changes.flatMap((change) =>
    change.kind === 'addBlock' && change.block.name === 'music.pitch' ? [change.block.slots] : [],
  );
  // Saved in letters spelled for the stand-in's key, F major, which spells this black key G♭.
  expect(pitches).toEqual([{ pitch: { name: 'Gb', octave: 5 } }]);
});

test('a drum row picks another drum, and a hertz row takes a typed number', async () => {
  await showPhraseMaker();
  fireEvent.click(screen.getByRole('button', { name: 'snare' }));
  pick('Drum', 'kick');
  fireEvent.click(screen.getByRole('button', { name: 'Hertz' }));
  typeNumber('Hertz', '440');

  const rows = screen.getAllByRole('rowheader').map((header) => header.textContent);
  expect(rows.slice(-2)).toEqual(['440 Hz', 'kick']);
});

test('a drum row is named as the drum blocks name it, in the grid and its picker', async () => {
  await showPhraseMaker();
  fireEvent.click(screen.getByRole('button', { name: 'snare' }));

  pick('Drum', 'hi hat');

  expect(cell('hi hat', 1)).toBeTruthy();
  expect(screen.getByRole('group', { name: 'Row hi hat' })).toBeTruthy();
});

test('with the turtle on, Drawing adds a forward 100 row, which can turn into an arc and save as one', async () => {
  const { record } = await showWithTurtle();

  fireEvent.click(screen.getByRole('button', { name: 'Drawing' }));
  expect(screen.getByRole('button', { name: 'forward 100' })).toBeTruthy();
  pick('Drawing', 'arc');
  typeNumber('radius', '50');
  fireEvent.click(cell('arc 90 50', 1));
  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  const drawn = record.applied[0]?.changes.flatMap((change) =>
    change.kind === 'addBlock' && change.block.name === 'turtle.arc' ? [change.block.slots] : [],
  );
  expect(drawn).toEqual([{ angle: 90, radius: 50 }]);
});

test('with the turtle off, there are no drawing or pen rows to add', async () => {
  await showPhraseMaker();

  expect(screen.queryByRole('button', { name: 'Drawing' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Pen' })).toBeNull();
});

test('opened from a tool block, the rows come from the blocks inside it', async () => {
  const project = makeToolProject([
    { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 5 } } },
    { name: 'music.rhythm', slots: { count: 2, value: '1/2' } },
  ]);
  await showPhraseMaker(project, true, 't1');

  const cells = screen.getAllByRole('button', { name: /, note \d$/ });
  expect(cells.map((button) => button.getAttribute('aria-label'))).toEqual([
    'do 5, note 1',
    'do 5, note 2',
  ]);
});

test('in F major a row typed la sharp shows ti flat, on its button and in its cells', async () => {
  const project = makeToolProject([
    { name: 'music.pitch', slots: { pitch: { name: 'la#', octave: 4 } } },
  ]);
  await showPhraseMaker(project, true, 't1');

  expect(screen.getByRole('button', { name: 'ti♭ 4' })).not.toBeNull();
  expect(cell('ti♭ 4', 1)).not.toBeNull();
});

const DO_5_TOOL = makeToolProject([
  { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 5 } } },
]);

test('opened from a tool block, each row action writes one edit step into its mouth', async () => {
  const { record } = await showPhraseMaker(DO_5_TOOL, true, 't1');

  fireEvent.click(screen.getByRole('button', { name: 'Hertz' }));
  chooseMore('Sort');
  fireEvent.click(screen.getByRole('button', { name: 'do 5' }));
  pick('Pitch', 're 5');
  fireEvent.click(screen.getByRole('button', { name: 'Remove row' }));

  expect(record.applied.map((step) => step.label)).toEqual([
    'phrase-maker.steps.addRow',
    'phrase-maker.steps.sortRows',
    'phrase-maker.steps.changeRow',
    'phrase-maker.steps.removeRow',
  ]);
});

test('typing a number into a row makes one edit step when the box is left, not one per key', async () => {
  const project = makeToolProject([{ name: 'music.hertz', slots: { hz: 392 } }]);
  const { record } = await showPhraseMaker(project, true, 't1');
  fireEvent.click(screen.getByRole('button', { name: '392 Hz' }));

  const box = screen.getByRole('spinbutton', { name: 'Hertz' });
  for (const typed of ['4', '44', '440']) fireEvent.change(box, { target: { value: typed } });
  fireEvent.blur(box);

  expect(record.applied).toHaveLength(1);
  expect(record.applied[0]?.changes).toEqual([
    { kind: 'setSlot', id: 'b1', slot: 'hz', before: 392, after: 440 },
  ]);
});

test('opened from the tools list without a tool block, row changes stay in the tool', async () => {
  const { record } = await showPhraseMaker();

  fireEvent.click(screen.getByRole('button', { name: 'Pitch' }));

  expect(record.applied).toEqual([]);
});

test('with the drums plugin off, there is no drum row', async () => {
  await showPhraseMaker(makeProject(), false);

  expect(screen.queryByRole('button', { name: 'snare, note 1' })).toBeNull();
});

test('after Remove row or Sort no row is picked, so a second press cannot change another row', async () => {
  await showPhraseMaker();

  fireEvent.click(screen.getByRole('button', { name: 'la 4' }));
  fireEvent.click(screen.getByRole('button', { name: 'Remove row' }));
  expect(screen.queryByRole('button', { name: 'Remove row' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'mi 4' }));
  chooseMore('Sort');
  expect(screen.queryByRole('button', { name: 'Remove row' })).toBeNull();
});
