// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { midiFile, noteOff, noteOn, program, QUARTER, trackName } from './make-midi';
import { chooseFile, showImport } from './show-import';

afterEach(cleanup);

// A violin track named "Tune" with two notes, and a drum track with one hit.
const SONG = midiFile(1, [
  [
    ...trackName('Tune'),
    ...program(0, 40),
    ...noteOn(0, 67),
    ...noteOff(QUARTER, 67),
    ...noteOn(0, 69),
    ...noteOff(QUARTER, 69),
  ],
  [...noteOn(0, 38, 9), ...noteOff(QUARTER, 38, 9)],
]);

function rowNames(): string[] {
  return screen.getAllByRole('row').map((row) => row.textContent);
}

test('a chosen MIDI file lists its parts, each with its instrument, notes and blocks', async () => {
  await showImport();

  await chooseFile(SONG);

  expect(rowNames()).toEqual([
    'AddPartInstrumentNotesBlocks',
    'Tunesound.violin210',
    'Part 2Drums110',
  ]);
  expect(screen.getByRole('checkbox', { name: 'Tune' })).toHaveProperty('checked', true);
});

test('a file that is not MIDI says so, and lists no parts', async () => {
  const record = await showImport();

  await chooseFile(new TextEncoder().encode('not music'));

  expect(record.announced).toEqual(['That file is not a MIDI file.']);
  expect(screen.queryByRole('table')).toBeNull();
});

test('Add to project adds only the chosen parts, in one edit step', async () => {
  const record = await showImport();
  await chooseFile(SONG);

  fireEvent.click(screen.getByRole('checkbox', { name: 'Part 2' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add to project' }));

  expect(record.applied.map((step) => step.label)).toEqual(['import-midi.steps.import']);
  expect(record.added).toEqual([[[{ name: 'logic.start', slots: { name: 'sound.violin' } }]]]);
  expect(record.unsavedWork).toEqual([true, false]);
});

test('parts of more than 3000 blocks in all show a warning with the count', async () => {
  await showImport(2000);

  await chooseFile(SONG);

  expect(screen.getByText(/make 4000 blocks, more than 3000/)).toBeTruthy();
});

test('with no part chosen, Add to project is off', async () => {
  await showImport();
  await chooseFile(SONG);

  fireEvent.click(screen.getByRole('checkbox', { name: 'Tune' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Part 2' }));

  expect(screen.getByRole('button', { name: 'Add to project' })).toHaveProperty('disabled', true);
});
