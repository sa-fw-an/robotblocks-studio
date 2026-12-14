// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ToolWindow } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { PhraseMakerView } from '../tools/phrase-maker-view';
import { makeToolProject } from './projects';
import { startPhraseMaker } from './start-phrase-maker';

afterEach(cleanup);

// The default grid: six 1/4 notes and a 1/2 note, with ti, la, sol, mi and re 4 and a snare drum.
async function showPhraseMaker(openedFrom?: string) {
  const project = openedFrom === undefined ? undefined : makeToolProject([]);
  const started = await startPhraseMaker(project);
  const toolWindow: ToolWindow = {
    openedFrom,
    mode: 'floating',
    saved: undefined,
    savedWork: undefined,
    saveWork: () => undefined,
    save: () => undefined,
    setUnsavedWork: () => undefined,
    close: () => undefined,
  };
  render(<PhraseMakerView api={started.api} toolWindow={toolWindow} />);
  return started;
}

function noteValues(): string[] {
  return screen
    .getAllByRole('button', { name: /^Note \d+, / })
    .map((button) => button.getAttribute('aria-label')?.split(', ')[1] ?? '');
}

function pick(list: string, option: string): void {
  const box = screen.getByRole('combobox', { name: list });
  const value = within(box).getByRole('option', { name: option }).getAttribute('value') ?? '';
  fireEvent.change(box, { target: { value } });
}

function pickNote(number: number, value: string): void {
  fireEvent.click(screen.getByRole('button', { name: `Note ${number}, ${value}` }));
}

function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

test('Split into parts with 5 picked turns a 1/4 note into a tuplet of five 1/20 notes', async () => {
  await showPhraseMaker();

  pickNote(1, '1/4');
  pick('Number of parts', '5');
  press('Split into parts');

  expect(noteValues().slice(0, 6)).toEqual(['1/20', '1/20', '1/20', '1/20', '1/20', '1/4']);
});

test('Split into parts with 4 picked gives four plain 1/16 notes', async () => {
  await showPhraseMaker();

  pickNote(1, '1/4');
  pick('Number of parts', '4');
  press('Split into parts');

  expect(noteValues().slice(0, 5)).toEqual(['1/16', '1/16', '1/16', '1/16', '1/4']);
});

test('Duplicate puts a copy of the note, with its marks, right after it', async () => {
  await showPhraseMaker();
  fireEvent.click(screen.getByRole('button', { name: 'sol 4, note 7' }));

  pickNote(7, '1/2');
  press('Duplicate');

  expect(noteValues().slice(5)).toEqual(['1/4', '1/2', '1/2']);
  expect(screen.getByRole('button', { name: 'sol 4, note 8' }).getAttribute('aria-pressed')).toBe(
    'true',
  );
});

test('in a triplet the button reads Duplicate tuplet and copies all three notes', async () => {
  await showPhraseMaker();
  pickNote(1, '1/4');
  press('Split in 3');

  pickNote(2, '1/12');
  press('Duplicate tuplet');

  expect(noteValues().slice(0, 7)).toEqual(['1/12', '1/12', '1/12', '1/12', '1/12', '1/12', '1/4']);
});

test('Change length turns a 1/4 note into a dotted 1/8 note', async () => {
  await showPhraseMaker();

  pickNote(1, '1/4');
  pick('New length', 'dotted 1/8');
  press('Change length');

  expect(noteValues()[0]).toBe('3/16');
});

test('a note in a tuplet offers its tuplet count instead of a length, and says why', async () => {
  await showPhraseMaker();
  pickNote(1, '1/4');
  press('Split in 3');

  pickNote(1, '1/12');

  expect(screen.queryByRole('combobox', { name: 'New length' })).toBeNull();
  expect(screen.getByText("A tuplet's notes change length with its count.")).toBeDefined();
  pick('Notes in the tuplet', '5');
  press('Set tuplet count');
  expect(noteValues().slice(0, 6)).toEqual(['1/20', '1/20', '1/20', '1/20', '1/20', '1/4']);
});

test('picking fewer notes for a tuplet says how many marked notes go, before anything changes', async () => {
  await showPhraseMaker();
  pickNote(1, '1/4');
  press('Split in 3');
  fireEvent.click(screen.getByRole('button', { name: 'sol 4, note 3' }));

  pickNote(1, '1/12');
  pick('Notes in the tuplet', '2');

  expect(
    screen.getByRole('button', { name: 'Set tuplet count' }).getAttribute('aria-describedby'),
  ).not.toBeNull();
  expect(screen.getByText('Marked notes taken away: 1')).toBeDefined();
  expect(noteValues()).toHaveLength(9);
  press('Set tuplet count');
  expect(noteValues().slice(0, 3)).toEqual(['1/8', '1/8', '1/4']);
});

test('opened from a tool block, the new note actions stay in the tool like Split, and Save is still one edit step', async () => {
  const { record } = await showPhraseMaker('t1');

  pickNote(1, '1/4');
  pick('Number of parts', '5');
  press('Split into parts');
  pickNote(2, '1/20');
  press('Duplicate tuplet');
  expect(record.applied).toEqual([]);
  press('Save as action');

  expect(record.applied).toHaveLength(1);
});
