// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { EditStep } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import type { MusicKeyService } from '../../music/services';
import { PhraseMakerView } from '../tools/phrase-maker-view';
import {
  C_MAJOR_KEY,
  C_SHARP_MAJOR_KEY,
  changingKey,
  F_MAJOR_KEY,
  G_FLAT_MAJOR_KEY,
} from './pitches-stand-in';
import { makeToolProject } from './projects';
import { makeToolWindow } from './show-phrase-maker';
import { startPhraseMaker } from './start-phrase-maker';

afterEach(cleanup);

// Opens the tool on one pitch row, in the project's key, and picks that row by its grid name.
async function editRow(
  pitch: { name: string; octave: number },
  musicKey: MusicKeyService,
  shown: string,
) {
  const project = makeToolProject([{ name: 'music.pitch', slots: { pitch } }]);
  const started = await startPhraseMaker(project, true, undefined, { musicKey });
  render(<PhraseMakerView api={started.api} toolWindow={makeToolWindow(started.api, 't1')} />);
  fireEvent.click(screen.getByRole('button', { name: shown }));
  return started.record;
}

// The add-row bar has a plain Pitch button too; the pitch list's name goes on with the picked pitch.
function pitchButton(): HTMLElement {
  return screen.getByRole('button', { name: /^Pitch ./ });
}

function chosenPitch(): string | null | undefined {
  return pitchButton().querySelector('.rbs-dropdown-value')?.textContent;
}

function pickPitch(label: string): void {
  fireEvent.click(pitchButton());
  fireEvent.click(screen.getByRole('option', { name: label }));
}

function typeOctave(value: string): void {
  const box = screen.getByRole('spinbutton', { name: 'Octave' });
  fireEvent.change(box, { target: { value } });
  fireEvent.blur(box);
}

// The pitches written into the tool block's mouth.
function writtenPitches(applied: EditStep[]): unknown[] {
  return applied.flatMap((step) =>
    step.changes.flatMap((change) =>
      change.kind === 'setSlot' && change.slot === 'pitch' ? [change.after] : [],
    ),
  );
}

function shownPitches(): (string | null)[] {
  fireEvent.click(pitchButton());
  const pitches = screen.getAllByRole('option').map((option) => option.textContent);
  fireEvent.click(pitchButton());
  return pitches;
}

test('in F major a row typed la sharp 4 shows ti flat 4 picked in the row editor', async () => {
  await editRow({ name: 'la#', octave: 4 }, F_MAJOR_KEY, 'ti♭ 4');

  expect(chosenPitch()).toBe('ti♭ 4');
});

test('picking a pitch writes the row in letters spelled for the key', async () => {
  const record = await editRow({ name: 'do', octave: 5 }, F_MAJOR_KEY, 'do 5');

  pickPitch('ti♭ 5');

  expect(writtenPitches(record.applied)).toEqual([{ name: 'Bb', octave: 5 }]);
});

test('in G flat major C flat 4 lists the 12 pitches written in octave 4, lowest first: C flat to B flat', async () => {
  await editRow({ name: 'Cb', octave: 4 }, G_FLAT_MAJOR_KEY, 'do♭ 4');

  expect(shownPitches()).toHaveLength(12);
  expect(shownPitches()[0]).toBe('do♭ 4');
  expect(shownPitches()[11]).toBe('ti♭ 4');
  expect(screen.getByRole('spinbutton', { name: 'Octave' }).getAttribute('value')).toBe('4');
});

test('an octave the row can’t use goes back to the one it has', async () => {
  const record = await editRow({ name: 'Cb', octave: 4 }, G_FLAT_MAJOR_KEY, 'do♭ 4');

  typeOctave('');

  expect(writtenPitches(record.applied)).toEqual([]);
  expect(screen.getByRole('spinbutton', { name: 'Octave' })).toHaveProperty('value', '4');
});

test('in G flat major changing the octave of C flat 4 to 5 gives C flat 5', async () => {
  const record = await editRow({ name: 'Cb', octave: 4 }, G_FLAT_MAJOR_KEY, 'do♭ 4');

  typeOctave('5');

  expect(writtenPitches(record.applied)).toEqual([{ name: 'Cb', octave: 5 }]);
});

test('an octave that is not a whole number changes nothing, and the box shows the old one', async () => {
  const record = await editRow({ name: 'sol', octave: 4 }, C_MAJOR_KEY, 'sol 4');

  typeOctave('4.5');

  expect(writtenPitches(record.applied)).toEqual([]);
  expect(screen.getByRole('spinbutton', { name: 'Octave' })).toHaveProperty('value', '4');
});

test('in C sharp major B sharp 4 lists the 12 pitches written in octave 4, lowest first: C sharp to B sharp', async () => {
  await editRow({ name: 'B#', octave: 4 }, C_SHARP_MAJOR_KEY, 'ti♯ 4');

  expect(shownPitches()).toHaveLength(12);
  expect(shownPitches()[0]).toBe('do♯ 4');
  expect(shownPitches()[11]).toBe('ti♯ 4');
});

test('in C sharp major changing the octave of B sharp 4 to 3 gives B sharp 3', async () => {
  const record = await editRow({ name: 'B#', octave: 4 }, C_SHARP_MAJOR_KEY, 'ti♯ 4');

  typeOctave('3');

  expect(writtenPitches(record.applied)).toEqual([{ name: 'B#', octave: 3 }]);
});

test('in C major a natural row shows as it is, and picking mi writes E', async () => {
  const record = await editRow({ name: 're', octave: 4 }, C_MAJOR_KEY, 're 4');
  expect(chosenPitch()).toBe('re 4');

  pickPitch('mi 4');

  expect(writtenPitches(record.applied)).toEqual([{ name: 'E', octave: 4 }]);
});

test('a row name music cannot read is listed as typed, and picking a pitch fixes it', async () => {
  const record = await editRow({ name: 'hello', octave: 4 }, F_MAJOR_KEY, 'hello 4');
  expect(chosenPitch()).toBe('hello 4');

  pickPitch('sol 4');

  expect(writtenPitches(record.applied)).toEqual([{ name: 'G', octave: 4 }]);
});

test('changing the key to F major while the tool is open names the row la♯ 4 again as ti♭ 4', async () => {
  const { key, changeToFMajor } = changingKey();
  const project = makeToolProject([
    { name: 'music.pitch', slots: { pitch: { name: 'la#', octave: 4 } } },
  ]);
  const started = await startPhraseMaker(project, true, undefined, { musicKey: key });
  render(<PhraseMakerView api={started.api} toolWindow={makeToolWindow(started.api, 't1')} />);
  expect(screen.getByRole('rowheader').textContent).toBe('la♯ 4');

  act(changeToFMajor);

  expect(screen.getByRole('rowheader').textContent).toBe('ti♭ 4');
});
