// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeProject, makeToolProject } from './projects';
import { cell, chooseMore, showPhraseMaker } from './show-phrase-maker';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('Save as action applies one edit step holding the whole phrase', async () => {
  const { record } = await showPhraseMaker();

  fireEvent.click(cell('sol 4', 1));
  fireEvent.click(cell('mi 4', 2));
  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  expect(record.applied).toHaveLength(1);
  expect(record.shown).toEqual(record.applied[0]?.focus);
  const blocks = record.applied[0]?.changes.flatMap((change) =>
    change.kind === 'addBlock' ? [change.block.name] : [],
  );
  expect(blocks?.filter((name) => name === 'music.note')).toHaveLength(7);
  expect(blocks?.filter((name) => name === 'music.pitch')).toHaveLength(2);
  expect(blocks?.filter((name) => name === 'music.rest')).toHaveLength(5);
});

test('after Save as action the status line says what it made, until the grid changes', async () => {
  await showPhraseMaker();

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));
  const made = screen.getByRole('status').textContent;
  fireEvent.click(cell('mi 4', 2));

  expect(made).toBe('Made the phrase action. Undo takes it back.');
  expect(screen.getByRole('status').textContent).not.toBe(made);
});

test('the notes run left to right in every language', async () => {
  await showPhraseMaker();

  expect(cell('sol 4', 1).closest('[dir]')?.getAttribute('dir')).toBe('ltr');
});

test('marking a cell plays its pitch, and unmarking it plays nothing', async () => {
  const { record } = await showPhraseMaker();

  fireEvent.click(cell('la 4', 3));
  fireEvent.click(cell('la 4', 3));

  expect(record.notes).toHaveLength(1);
  expect(record.notes[0]).toMatchObject({ hz: 440, instrument: 'sound.electronic-synth' });
  expect(cell('la 4', 3).getAttribute('aria-pressed')).toBe('false');
});

test('a set-instrument in the tool block mouth is the instrument the preview plays', async () => {
  const project = makeToolProject([
    { name: 'music.set-instrument', slots: { instrument: 'sound.violin' } },
    { name: 'music.pitch', slots: { pitch: { name: 'la', octave: 4 } } },
  ]);
  const { record } = await showPhraseMaker(project, false, 't1');

  fireEvent.click(cell('la 4', 1));

  expect(record.notes[0]).toMatchObject({ hz: 440, instrument: 'sound.violin' });
});

test('Play plays the marked cells column by column, drums as hits, and then turns back into Play', async () => {
  const { record } = await showPhraseMaker();
  fireEvent.click(cell('snare', 2));
  record.hits.length = 0;
  vi.useFakeTimers();

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  expect(record.hits).toEqual([
    { channel: 'phrase-maker', instrument: 'drums.snare', length: 2 / 3, volume: 50 },
  ]);
  act(() => {
    vi.advanceTimersByTime(10_000);
  });

  expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
});

test('Play follows the project tempo: at 120 a 1/4 note lasts half a second', async () => {
  const { record } = await showPhraseMaker(makeProject(), true, undefined, 120);
  fireEvent.click(cell('snare', 1));
  record.hits.length = 0;
  vi.useFakeTimers();

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  act(() => {
    vi.advanceTimersByTime(600);
  });

  expect(record.hits).toEqual([
    { channel: 'phrase-maker', instrument: 'drums.snare', length: 0.5, volume: 50 },
  ]);
});

test('picking a note value and Split in 3 turns it into a triplet', async () => {
  await showPhraseMaker();

  fireEvent.click(screen.getByRole('button', { name: 'Note 1, 1/4' }));
  fireEvent.click(screen.getByRole('button', { name: 'Split in 3' }));

  expect(screen.getAllByRole('button', { name: /^Note \d, 1\/12$/ })).toHaveLength(3);
});

test('only one cell is a Tab stop, and the arrow keys move the focus around the grid', async () => {
  await showPhraseMaker();
  expect(cell('ti 4', 1).tabIndex).toBe(0);
  expect(cell('la 4', 1).tabIndex).toBe(-1);
  act(() => {
    cell('ti 4', 1).focus();
  });

  fireEvent.keyDown(cell('ti 4', 1), { key: 'ArrowDown' });
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'ArrowRight' });

  expect(document.activeElement).toBe(cell('la 4', 2));
  expect(cell('la 4', 2).tabIndex).toBe(0);
  expect(cell('ti 4', 1).tabIndex).toBe(-1);
});

test('Show lyrics shows a box under each note, and Save as action prints the words in each note', async () => {
  const { record } = await showPhraseMaker();

  chooseMore('Show lyrics');
  fireEvent.change(screen.getByRole('textbox', { name: 'Lyrics, note 1' }), {
    target: { value: 'twin' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  const printed = record.applied[0]?.changes.flatMap((change) =>
    change.kind === 'addBlock' && change.block.name === 'logic.print' ? [change.block.slots] : [],
  );
  expect(printed).toHaveLength(7);
  expect(printed?.[0]).toEqual({ value: 'twin' });
});

test('Export saves the grid as a web page, and keeps its address until the download starts', async () => {
  await showPhraseMaker();
  vi.useFakeTimers();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  const names: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });

  chooseMore('Export');
  expect(names).toHaveLength(1);
  expect(revoke).not.toHaveBeenCalled();

  act(() => {
    vi.runAllTimers();
  });
  expect(revoke).toHaveBeenCalledWith('blob:test');
});

test("a note's value button is as wide as its cells, so the footer's columns line up with the grid's", async () => {
  await showPhraseMaker();

  const cellWidth = cell('sol 4', 1).style.width;

  expect(cellWidth).not.toBe('');
  expect(screen.getByRole('button', { name: /^Note 1,/ }).style.width).toBe(cellWidth);
});
