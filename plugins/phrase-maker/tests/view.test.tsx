// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Project, ToolWindow } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { PhraseMakerView } from '../tools/phrase-maker-view';
import { makeProject, makeToolProject } from './projects';
import { startPhraseMaker } from './start-phrase-maker';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function makeToolWindow(openedFrom?: string) {
  const unsavedWork: boolean[] = [];
  const toolWindow: ToolWindow = {
    openedFrom,
    mode: 'floating',
    saved: undefined,
    savedWork: undefined,
    saveWork: () => undefined,
    save: () => undefined,
    setUnsavedWork: (hasUnsavedWork) => unsavedWork.push(hasUnsavedWork),
    close: () => undefined,
  };
  return { toolWindow, unsavedWork };
}

async function showPhraseMaker(
  project: Project = makeProject(),
  hasDrums = true,
  openedFrom?: string,
  bpm?: number,
) {
  const started = await startPhraseMaker(project, hasDrums, bpm);
  const { toolWindow, unsavedWork } = makeToolWindow(openedFrom);
  render(<PhraseMakerView api={started.api} toolWindow={toolWindow} />);
  return { ...started, unsavedWork };
}

async function showWithTurtle() {
  const started = await startPhraseMaker(makeProject(), true, undefined, { hasTurtle: true });
  render(<PhraseMakerView api={started.api} toolWindow={makeToolWindow().toolWindow} />);
  return started;
}

function cell(row: string, note: number): HTMLElement {
  return screen.getByRole('button', { name: `${row}, note ${note}` });
}

// A number box counts when the focus leaves it, as when a person types and moves on.
function typeNumber(name: string, value: string): void {
  const box = screen.getByRole('spinbutton', { name });
  fireEvent.change(box, { target: { value } });
  fireEvent.blur(box);
}

// The pitch list is picked by what it shows, as a person picks it.
function pickPitch(label: string): void {
  const value = screen.getByRole('option', { name: label }).getAttribute('value') ?? '';
  fireEvent.change(screen.getByRole('combobox', { name: 'Pitch' }), { target: { value } });
}

test('Save as action applies one edit step holding the whole phrase, then the window has no unsaved work', async () => {
  const { record, unsavedWork } = await showPhraseMaker();

  fireEvent.click(cell('sol 4', 1));
  fireEvent.click(cell('mi 4', 2));
  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  expect(record.applied).toHaveLength(1);
  const blocks = record.applied[0]?.changes.flatMap((change) =>
    change.kind === 'addBlock' ? [change.block.name] : [],
  );
  expect(blocks?.filter((name) => name === 'music.note')).toHaveLength(7);
  expect(blocks?.filter((name) => name === 'music.pitch')).toHaveLength(2);
  expect(blocks?.filter((name) => name === 'music.rest')).toHaveLength(5);
  expect(unsavedWork).toEqual([true, true, false]);
  expect(record.announced).toEqual(['Saved as an action.']);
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
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  expect(record.hits).toEqual([
    { channel: 'phrase-maker', instrument: 'drums.snare', length: 2 / 3, volume: 50 },
  ]);
  expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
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

  pickPitch('sol♭ 4');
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
  fireEvent.change(screen.getByRole('combobox', { name: 'Drum' }), {
    target: { value: 'kick' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Hertz' }));
  typeNumber('Hertz', '440');

  const rows = screen.getAllByRole('rowheader').map((header) => header.textContent);
  expect(rows.slice(-2)).toEqual(['440 Hz', 'kick']);
});

test('only one cell is a Tab stop, and the arrow keys move the focus around the grid', async () => {
  await showPhraseMaker();
  expect(cell('ti 4', 1).tabIndex).toBe(0);
  expect(cell('la 4', 1).tabIndex).toBe(-1);
  act(() => {
    cell('ti 4', 1).focus();
  });

  fireEvent.keyDown(cell('ti 4', 1), { key: 'ArrowDown' });
  fireEvent.keyDown(cell('la 4', 1), { key: 'ArrowRight' });

  expect(document.activeElement).toBe(cell('la 4', 2));
  expect(cell('la 4', 2).tabIndex).toBe(0);
  expect(cell('ti 4', 1).tabIndex).toBe(-1);
});

test('Lyrics shows a box under each note, and Save as action prints the words in each note', async () => {
  const { record } = await showPhraseMaker();

  fireEvent.click(screen.getByRole('button', { name: 'Lyrics' }));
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

test('with the turtle on, Drawing adds a forward 100 row, which can turn into an arc and save as one', async () => {
  const { record } = await showWithTurtle();

  fireEvent.click(screen.getByRole('button', { name: 'Drawing' }));
  expect(screen.getByRole('button', { name: 'forward 100' })).toBeTruthy();
  fireEvent.change(screen.getByRole('combobox', { name: 'Drawing' }), {
    target: { value: 'arc' },
  });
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
  fireEvent.click(screen.getByRole('button', { name: 'Sort' }));
  fireEvent.click(screen.getByRole('button', { name: 'do 5' }));
  pickPitch('re 5');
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

test('opened from Settings without a tool block, row changes stay in the tool', async () => {
  const { record } = await showPhraseMaker();

  fireEvent.click(screen.getByRole('button', { name: 'Pitch' }));

  expect(record.applied).toEqual([]);
});

test('with the drums plugin off, there is no drum row', async () => {
  await showPhraseMaker(makeProject(), false);

  expect(screen.queryByRole('button', { name: 'snare, note 1' })).toBeNull();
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

  fireEvent.click(screen.getByRole('button', { name: 'Export' }));
  expect(names).toHaveLength(1);
  expect(revoke).not.toHaveBeenCalled();

  act(() => {
    vi.runAllTimers();
  });
  expect(revoke).toHaveBeenCalledWith('blob:test');
});
