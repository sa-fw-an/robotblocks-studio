// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { FileChooser } from '../src/pickers/file-chooser';
import { DropdownList, YesNoSwitch } from '../src/pickers/list-pickers';
import { NameList } from '../src/pickers/name-list';
import { renderPicker } from './picker-setup';

afterEach(cleanup);

test('choosing yes in the yes/no switch commits true', () => {
  const calls = renderPicker(YesNoSwitch, { value: false });
  fireEvent.click(screen.getByRole('option', { name: 'yes' }));
  expect(calls.commits).toEqual([true]);
});

test('a list opens with focus on the picked choice', () => {
  renderPicker(YesNoSwitch, { value: false });
  expect(document.activeElement).toBe(screen.getByRole('option', { name: 'no' }));
});

test('the yes/no switch of an empty slot has nothing picked', () => {
  renderPicker(YesNoSwitch, { value: null });
  const picked = screen.queryAllByRole('option', { selected: true });
  expect(picked).toEqual([]);
});

test('arrow keys move through a list and Enter chooses', () => {
  const calls = renderPicker(YesNoSwitch, { value: true });
  fireEvent.keyDown(screen.getByRole('option', { name: 'yes' }), { key: 'ArrowDown' });
  const noOption = screen.getByRole('option', { name: 'no' });
  expect(document.activeElement).toBe(noOption);
  fireEvent.keyDown(noOption, { key: 'Enter' });
  expect(calls.commits).toEqual([false]);
});

test('a dropdown shows the words for its ids and commits the id', () => {
  const calls = renderPicker(DropdownList, { value: 'sine', options: ['sine', 'square'] });
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
    'sine word',
    'square word',
  ]);
  fireEvent.click(screen.getByRole('option', { name: 'square word' }));
  expect(calls.commits).toEqual(['square']);
});

test('the name list shows the names it is given and commits the chosen one', () => {
  const calls = renderPicker(NameList, { value: 'box', quickPicks: ['box', 'score'] });
  fireEvent.click(screen.getByRole('option', { name: 'score' }));
  expect(calls.commits).toEqual(['score']);
});

test('the name list makes a new name from typed text', () => {
  const calls = renderPicker(NameList, { value: 'box', quickPicks: ['box'] });
  const box = screen.getByRole('textbox', { name: 'New name' });
  fireEvent.change(box, { target: { value: ' lives ' } });
  fireEvent.submit(box);
  expect(calls.commits).toEqual(['lives']);
});

test('the name list refuses a blank new name', () => {
  const calls = renderPicker(NameList, { value: 'box', quickPicks: ['box'] });
  fireEvent.submit(screen.getByRole('textbox', { name: 'New name' }));
  expect(screen.getByText("This can't be empty.")).toBeDefined();
  expect(calls.commits).toEqual([]);
});

test('the file chooser shows file names and commits only the asset id', () => {
  const quickPicks = [
    { asset: 'a1', name: 'cat.png' },
    { asset: 'a2', name: 'dog.png' },
  ];
  const calls = renderPicker(FileChooser, { value: { asset: 'a1' }, quickPicks });
  fireEvent.click(screen.getByRole('option', { name: 'dog.png' }));
  expect(calls.commits).toEqual([{ asset: 'a2' }]);
});

test('with no files in the project, the file chooser says where to add one', () => {
  renderPicker(FileChooser, { value: { asset: 'a1' } });
  expect(screen.getByText('This project has no files yet.')).toBeDefined();
  expect(screen.getByText('To add one, use “Add” under the blocks.')).toBeDefined();
});
