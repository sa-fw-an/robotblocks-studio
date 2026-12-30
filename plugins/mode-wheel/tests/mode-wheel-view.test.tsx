// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FoundBlock } from '../../tools/services';
import { showModeWheel } from './show-mode-wheel';

// The download is the browser's; the test only checks what the tool hands it.
const downloads = vi.hoisted(() => [] as { fileName: string; contents: unknown }[]);
vi.mock('@rbs/plugin-api', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  downloadFile: (fileName: string, contents: unknown) => downloads.push({ fileName, contents }),
}));

afterEach(() => {
  cleanup();
  downloads.length = 0;
  vi.useRealTimers();
});

function chooseFromMore(name: string): void {
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
}

function pickFile(name: string, text: string): void {
  const file = new File([text], name, { type: 'text/plain' });
  fireEvent.change(screen.getByLabelText('Import a .scl or .json file'), {
    target: { files: [file] },
  });
}

const SET_KEY_DORIAN = {
  id: 'b2',
  block: { name: 'music.set-key', slots: { key: 'C', mode: 'dorian' } },
};

test('a set-key block inside the tool block picks the mode the wheel starts from', async () => {
  await showModeWheel([SET_KEY_DORIAN]);

  expect(screen.getByRole('group', { name: 'Steps in the mode' }).textContent).toContain('dorian');
  expect(screen.getByRole('checkbox', { name: 'mi' }).getAttribute('aria-checked')).toBe('false');
});

test('with no setup and nothing saved, the wheel starts from major', async () => {
  await showModeWheel();

  expect(screen.getByRole('checkbox', { name: 'mi' }).getAttribute('aria-checked')).toBe('true');
});

test('turning a step on plays it and keeps the steps and tuning in the project, and in this browser', async () => {
  const record = await showModeWheel();

  fireEvent.click(screen.getByRole('checkbox', { name: 'do♯' }));

  expect(screen.getByRole('checkbox', { name: 'do♯' }).getAttribute('aria-checked')).toBe('true');
  expect(record.played).toHaveLength(1);
  const kept = {
    steps: [true, true, true, false, true, true, false, true, false, true, false, true],
    tuning: '',
  };
  expect(record.saved.at(-1)).toEqual({ ...kept, ownModes: [] });
  expect(record.kept.at(-1)).toEqual({ ...kept, setup: { mode: '', temperament: '' } });
});

const SET_MINOR: FoundBlock = {
  id: 'k1',
  block: { name: 'music.set-key', slots: { key: 'C', mode: 'minor' } },
};

test('the mode kept in the project comes back, until the blocks in the tool block change', async () => {
  const steps = Array.from({ length: 12 }, (_isIn, step) => step === 0 || step === 1);
  const kept = { steps, tuning: '', setup: { mode: 'minor', temperament: '' } };

  await showModeWheel([SET_MINOR], undefined, kept);
  expect(screen.getByRole('checkbox', { name: 'do♯' }).getAttribute('aria-checked')).toBe('true');
  cleanup();
  await showModeWheel([], undefined, kept);

  expect(screen.getByRole('checkbox', { name: 'do♯' }).getAttribute('aria-checked')).toBe('false');
});

test('pressing the tonic, which always stays in, changes nothing: no Undo and nothing kept', async () => {
  const record = await showModeWheel();

  fireEvent.click(screen.getByRole('checkbox', { name: 'do' }));

  expect(screen.getByRole('button', { name: 'Undo' })).toHaveProperty('disabled', true);
  expect(record.kept).toEqual([]);
});

test('Undo takes back the last change on the wheel', async () => {
  await showModeWheel();
  fireEvent.click(screen.getByRole('button', { name: 'Invert' }));

  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

  expect(screen.getByRole('group', { name: 'Steps in the mode' }).textContent).toContain('major');
});

test('Make blocks writes one define-mode block in one edit step', async () => {
  const record = await showModeWheel([SET_KEY_DORIAN]);
  fireEvent.change(screen.getByRole('textbox', { name: 'Mode name' }), {
    target: { value: 'mine' },
  });

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.applied).toHaveLength(1);
  expect(record.shown).toEqual(['new1']);
  expect(record.applied[0]?.label).toBe('mode-wheel.steps.makeMode');
  const [defineMode] = record.written[0] ?? [];
  expect(defineMode?.name).toBe('music.define-mode');
  expect(defineMode?.slots).toEqual({ name: 'mine' });
  expect(defineMode?.inside?.do?.map((pitch) => pitch.slots?.pitch)).toEqual([
    { name: 'C', octave: 4 },
    { name: 'D', octave: 4 },
    { name: 'D#', octave: 4 },
    { name: 'F', octave: 4 },
    { name: 'G', octave: 4 },
    { name: 'A', octave: 4 },
    { name: 'A#', octave: 4 },
  ]);
});

test('picking a named mode from the list sets the wheel to it, and Undo takes it back', async () => {
  await showModeWheel();

  fireEvent.click(screen.getByRole('button', { name: /^Load a mode/ }));
  fireEvent.click(screen.getByRole('option', { name: 'hirajoshi' }));

  expect(screen.getByRole('group', { name: 'Steps in the mode' }).textContent).toContain(
    'hirajoshi',
  );
  expect(screen.getByRole('checkbox', { name: 'do♯' }).getAttribute('aria-checked')).toBe('true');
  expect(screen.getByRole('checkbox', { name: 'mi' }).getAttribute('aria-checked')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(screen.getByRole('checkbox', { name: 'mi' }).getAttribute('aria-checked')).toBe('true');
});

test('Play is the first and only main action', async () => {
  await showModeWheel();

  const main = document.querySelectorAll('.rbs-tool-main');

  expect(main).toHaveLength(1);
  expect(main[0]?.textContent).toBe('Play');
  expect(document.querySelector('.rbs-tool-actions button')).toBe(main[0]);
});

test('after Make blocks the status line says what it made and that undo takes them back', async () => {
  await showModeWheel();

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(screen.getByRole('status').textContent).toBe(
    'Made the mode blocks. Undo in the top bar takes them back.',
  );
});

test('the action bar has Play, then Make blocks, then Undo, as other tools with their own Undo do', async () => {
  await showModeWheel();

  const bar = [...document.querySelectorAll('.rbs-tool-actions > button')];

  expect(bar.map((button) => button.textContent)).toEqual(['Play', 'Make blocks', 'Undo']);
});

test('the more menu saves and imports files with the same words as the Temperament tool', async () => {
  await showModeWheel();

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));

  expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
    'Clear',
    'Save as .scl file',
    'Save as .json file',
    'Import a .scl or .json file',
  ]);
});

test('the status line names the mode, its notes and the steps between them', async () => {
  await showModeWheel();

  expect(screen.getByRole('status').textContent).toBe('major: 7 notes, steps 2 2 1 2 2 2 1');
});

test('Clear, in the more menu, keeps only the tonic', async () => {
  await showModeWheel();

  chooseFromMore('Clear');

  expect(screen.getByRole('status').textContent).toBe('custom: 1 notes, steps 12');
});

test('a mode chip sets the wheel to that mode and shows as chosen', async () => {
  await showModeWheel();

  fireEvent.click(screen.getByRole('button', { name: 'dorian' }));

  expect(screen.getByRole('button', { name: 'dorian' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('checkbox', { name: 'mi' }).getAttribute('aria-checked')).toBe('false');
});

test('Save as .json file downloads the mode named for its picked mode', async () => {
  await showModeWheel([SET_KEY_DORIAN]);

  chooseFromMore('Save as .json file');

  expect(downloads[0]?.fileName).toBe('mode-dorian.json');
  expect(JSON.parse(String(downloads[0]?.contents))).toEqual({
    name: 'dorian',
    edo: 12,
    pattern: [2, 1, 2, 2, 2, 1, 2],
  });
});

test('Save as .scl file downloads the mode in cents', async () => {
  await showModeWheel();

  chooseFromMore('Save as .scl file');

  expect(downloads[0]?.fileName).toBe('mode-major.scl');
  expect(String(downloads[0]?.contents)).toContain('\nmajor\n7\n200.00\n');
});

test('importing a mode file sets the wheel and the name, as one change Undo takes back', async () => {
  await showModeWheel();

  pickFile('mine.json', '{"name": "mine", "edo": 12, "pattern": [3, 2, 2, 3, 2]}');

  await waitFor(() => {
    expect(screen.getByRole('checkbox', { name: 're♯' }).getAttribute('aria-checked')).toBe('true');
  });
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Mode name' }).value).toBe('mine');
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(screen.getByRole('checkbox', { name: 'mi' }).getAttribute('aria-checked')).toBe('true');
});

test('a file that does not fit the wheel changes nothing, and the tool says why', async () => {
  const record = await showModeWheel();

  pickFile('just.scl', 'Just\n3\n5/4\n3/2\n2/1\n');

  const message = await screen.findByRole('alert');
  await waitFor(() => {
    expect(message.textContent).toContain('5 to 55 equal steps');
  });
  expect(record.saved).toEqual([]);
});

function chooseSteps(count: number): void {
  fireEvent.click(screen.getByRole('button', { name: /^Steps to the octave/ }));
  fireEvent.click(screen.getByRole('option', { name: `${String(count)} equal steps` }));
}

test('picking 19 steps keeps major, now with 19 wedges and gaps of 3 and 2', async () => {
  await showModeWheel();

  chooseSteps(19);

  expect(screen.getAllByRole('checkbox')).toHaveLength(19);
  expect(screen.getByRole('status').textContent).toBe('major: 7 notes, steps 3 3 2 3 3 3 2');
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(screen.getAllByRole('checkbox')).toHaveLength(12);
});

test('a step of 19 plays at its own hertz: step 19 would be the octave', async () => {
  const record = await showModeWheel();
  chooseSteps(19);

  fireEvent.click(screen.getByRole('checkbox', { name: '1' }));

  const middleC = 440 * 2 ** (-9 / 12);
  expect(record.played[0]?.hz).toBeCloseTo(middleC * 2 ** (1 / 19));
});

test('Make blocks in 19 steps writes set-temperament equal-19, then define-mode of pitch numbers', async () => {
  const record = await showModeWheel();
  chooseSteps(19);

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  const [tuning, defineMode] = record.written[0] ?? [];
  expect(tuning?.name).toBe('music.set-temperament');
  expect(tuning?.slots?.temperament).toBe('equal-19');
  expect(defineMode?.name).toBe('music.define-mode');
  expect(defineMode?.inside?.do?.map((block) => block.slots?.number)).toEqual([
    0, 3, 6, 8, 11, 14, 17,
  ]);
});

test('in 24 steps, which music has no temperament for, Make blocks is off and the tool says why', async () => {
  await showModeWheel();

  chooseSteps(24);

  expect(screen.getAllByRole('checkbox')).toHaveLength(24);
  expect(screen.getByRole('button', { name: 'Make blocks' })).toHaveProperty('disabled', true);
  expect(screen.getByText(/Make blocks works with 5, 7, 12, 17, 19, 31 equal steps/)).toBeTruthy();
});

test('a set-temperament to equal-19 inside the tool block starts the wheel in 19 steps', async () => {
  await showModeWheel([
    { id: 'b3', block: { name: 'music.set-temperament', slots: { temperament: 'equal-19' } } },
    SET_KEY_DORIAN,
  ]);

  expect(screen.getAllByRole('checkbox')).toHaveLength(19);
  expect(screen.getByRole('status').textContent).toBe('dorian: 7 notes, steps 3 2 3 3 3 2 3');
});

test('importing a .json file of 19 steps turns the wheel to 19 steps', async () => {
  await showModeWheel();

  pickFile('nineteen.json', '{"name": "nineteen", "edo": 19, "pattern": [3, 3, 2, 3, 3, 3, 2]}');

  await waitFor(() => {
    expect(screen.getAllByRole('checkbox')).toHaveLength(19);
  });
});

test('switching to 19 steps and back brings back the mode each had', async () => {
  await showModeWheel();
  fireEvent.click(screen.getByRole('checkbox', { name: 'do♯' }));
  chooseSteps(19);
  fireEvent.click(screen.getByRole('checkbox', { name: '1' }));

  chooseSteps(12);
  expect(screen.getByRole('checkbox', { name: 'do♯' }).getAttribute('aria-checked')).toBe('true');
  chooseSteps(19);
  expect(screen.getByRole('checkbox', { name: '1' }).getAttribute('aria-checked')).toBe('true');
});

function chooseTuning(name: string): void {
  fireEvent.click(screen.getByRole('button', { name: /^Steps to the octave/ }));
  fireEvent.click(screen.getByRole('option', { name }));
}

test('in just intonation the wedges are its notes and a step plays at its ratio from C4 at 264 Hz', async () => {
  const record = await showModeWheel();

  chooseTuning('Just intonation');
  fireEvent.click(screen.getByRole('checkbox', { name: 'D♭' }));

  expect(screen.getAllByRole('checkbox')).toHaveLength(12);
  expect(record.played[0]?.hz).toBeCloseTo(264 * (16 / 15));
});

test('Make blocks in just intonation writes set-temperament just, then define-mode of its note names', async () => {
  const record = await showModeWheel();
  chooseTuning('Just intonation');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  const [tuning, defineMode] = record.written[0] ?? [];
  expect(tuning?.slots?.temperament).toBe('just');
  expect(defineMode?.inside?.do?.map((block) => block.slots?.pitch)).toContainEqual({
    name: 'E',
    octave: 4,
  });
});

test('in 1/3-comma meantone major sits on its own 19 named steps', async () => {
  await showModeWheel();

  chooseTuning('1/3-comma meantone (19 notes)');

  expect(screen.getAllByRole('checkbox')).toHaveLength(19);
  expect(screen.getByRole('checkbox', { name: 'D' }).getAttribute('aria-checked')).toBe('true');
  expect(screen.getByRole('checkbox', { name: 'C♯' }).getAttribute('aria-checked')).toBe('false');
});

test('Play plays the mode up to the octave and back down, then turns back into Play', async () => {
  const record = await showModeWheel();
  vi.useFakeTimers();

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  act(() => {
    vi.advanceTimersByTime(3000);
  });
  expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
  act(() => {
    vi.advanceTimersByTime(5000);
  });

  expect(record.played).toHaveLength(15);
  expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
});
