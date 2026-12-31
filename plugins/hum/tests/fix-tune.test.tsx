// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { press, showHum, shownNotes } from './show-hum';

afterEach(cleanup);

const NOTES = [48, 52, 55].map((semitone) => ({ semitone, sixteenths: 4 }));
const SAVED = { notes: NOTES, bpm: 90, made: [] };

function status(): string | null {
  return screen.getByRole('status').textContent;
}

function pressKey(key: string, more = {}): void {
  const picked = screen.getByRole('group', { name: 'Notes of your tune' });
  const note = picked.querySelector('[aria-pressed="true"]') ?? picked;
  fireEvent.keyDown(note, { key, ...more });
}

function chooseMore(name: string): void {
  press('More actions');
  fireEvent.click(screen.getByRole('menuitem', { name }));
}

test('Higher and Lower change the picked note, and it sounds', async () => {
  const hum = await showHum(SAVED);

  press('Note 3: G 4, 1/4');
  press('Higher');
  press('Higher');
  press('Lower');

  expect(shownNotes()).toEqual(['C 4', 'E 4', 'G# 4']);
  expect(hum.record.tried).toHaveLength(3);
});

test('the arrow keys pick and move notes, Delete takes one out, and the focus stays in the tune', async () => {
  await showHum(SAVED);

  pressKey('ArrowRight');
  pressKey('ArrowUp');
  pressKey('ArrowUp', { shiftKey: true });
  expect(shownNotes()).toEqual(['C 4', 'F 5', 'G 4']);

  pressKey('End');
  pressKey('Delete');
  expect(shownNotes()).toEqual(['C 4', 'F 5']);
  expect(document.activeElement?.textContent).toBe('F 5');
});

test('Split, Join with next, Delete and the length fix the rhythm', async () => {
  const hum = await showHum(SAVED);

  press('Split');
  expect(shownNotes()).toEqual(['C 4', 'C 4', 'E 4', 'G 4']);
  press('Join with next');
  expect(shownNotes()).toEqual(['C 4', 'E 4', 'G 4']);
  press('Delete');
  expect(shownNotes()).toEqual(['E 4', 'G 4']);
  fireEvent.click(screen.getByRole('button', { name: /^Length of the note/ }));
  fireEvent.click(screen.getByRole('option', { name: '3/8' }));

  expect(hum.record.kept.at(-1)).toMatchObject({ notes: [{ sixteenths: 6 }, { sixteenths: 4 }] });
});

test('deleting every note brings the way to start back', async () => {
  await showHum(SAVED);

  NOTES.forEach(() => {
    press('Delete');
  });

  expect(shownNotes()).toEqual([]);
  expect(screen.getByText(/Press Record, then hum/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Make blocks' })).toBeNull();
});

test('the whole tune moves an octave, into the project key, or away', async () => {
  await showHum({
    ...SAVED,
    notes: [49, 51, 53, 54, 56, 49].map((semitone) => ({ semitone, sixteenths: 4 })),
  });

  chooseMore("Move into the project's key");
  expect(shownNotes()).toEqual(['C 4', 'D 4', 'E 4', 'F 4', 'G 4', 'C 4']);
  expect(status()).toContain('Moved your tune');
  chooseMore("Move into the project's key");
  expect(status()).toContain('already fits');
  chooseMore('Octave up');
  expect(shownNotes()[0]).toBe('C 5');
  chooseMore('Clear');
  expect(shownNotes()).toEqual([]);
});

test('Record is the main button until there is a tune, and then Play is', async () => {
  await showHum();
  expect(document.querySelector('.rbs-tool-main')?.textContent).toBe('Record');
  expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
  cleanup();

  await showHum(SAVED);
  expect(document.querySelector('.rbs-tool-main')?.textContent).toBe('Play');
  expect(screen.getByRole('button', { name: 'Record' })).toBeTruthy();
});

test('Play plays the tune at its tempo, marks the note that sounds, and stops', async () => {
  const hum = await showHum(SAVED);

  press('Play');

  const [steps = []] = hum.record.previews;
  expect(steps.map(({ seconds }) => seconds)).toEqual([60 / 90, 60 / 90, 60 / 90]);
  expect(Math.round(steps[0]?.notes[0]?.hz ?? 0)).toBe(262);
  expect(document.querySelectorAll('[data-playing]')).toHaveLength(1);
  press('Stop');
  expect(document.querySelectorAll('[data-playing]')).toHaveLength(0);
});

test('Make blocks writes the tune spelled for the key, and then the button updates those blocks', async () => {
  const hum = await showHum({ ...SAVED, bpm: 120 });

  press('Make blocks');

  const [blocks = []] = hum.record.written;
  expect(hum.record.shown).toEqual(['new1']);
  expect(blocks.map(({ name }) => name)).toEqual([
    'music.set-tempo',
    ...NOTES.map(() => 'music.note'),
  ]);
  expect(status()).toContain('Made the note blocks');
  // The tool keeps which blocks it made, so it can update them after a reload too.
  expect(hum.record.kept.at(-1)).toMatchObject({ notes: NOTES, made: ['new1'] });
  press('Update blocks');
  expect(status()).toContain('Updated the note blocks');
});

test('a tempo counts once Enter is pressed, and one the blocks can not take is dropped', async () => {
  const hum = await showHum(SAVED);
  const box = screen.getByRole('spinbutton');

  fireEvent.change(box, { target: { value: '1' } });
  expect(hum.record.kept).toEqual([]);
  fireEvent.change(box, { target: { value: '140' } });
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(hum.record.kept.at(-1)).toMatchObject({ bpm: 140 });

  fireEvent.change(box, { target: { value: '5' } });
  fireEvent.blur(box);
  expect(box).toHaveProperty('value', '140');
});
