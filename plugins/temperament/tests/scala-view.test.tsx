// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { showTemperament } from './show-temperament';

// The download is the browser's; the test only checks what the tool hands it.
const downloads = vi.hoisted(() => [] as { fileName: string; contents: unknown }[]);
vi.mock('@rbs/plugin-api', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  downloadFile: (fileName: string, contents: unknown) => downloads.push({ fileName, contents }),
}));

afterEach(() => {
  cleanup();
  downloads.length = 0;
});

// The less used actions are in the ⋯ menu.
function chooseFromMore(name: string): void {
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
}

function pickFile(text: string, name = 'tuning.scl'): void {
  const file = new File([text], name, { type: 'text/plain' });
  fireEvent.change(screen.getByLabelText('Import a .scl or .json file'), {
    target: { files: [file] },
  });
}

test('loading a .scl file makes it the custom temperament, in one edit step, and shows it', async () => {
  const record = await showTemperament();

  pickFile('! a comment\nThree steps\n3\n6/5\n700.0\n2/1\n');

  await waitFor(() => {
    expect(record.custom).toEqual(['1/1', '6/5', '1.498307']);
  });
  expect(record.applied.map((step) => step.label)).toEqual(['temperament.steps.loadScala']);
  expect(screen.getByRole('button', { name: 'Temperament custom' })).toBeDefined();
});

test('a bad .scl file changes nothing, and the tool says what is wrong', async () => {
  const record = await showTemperament();

  pickFile('Broken\n2\n9/8\n');

  const message = await screen.findByText('That .scl file says it has 2 pitches, but it has 1.');
  expect(message.getAttribute('role')).toBe('alert');
  expect(record.applied).toEqual([]);
});

test('Save as .scl file downloads the temperament shown as a .scl file', async () => {
  await showTemperament();

  chooseFromMore('Save as .scl file');

  expect(downloads).toHaveLength(1);
  expect(downloads[0]?.fileName).toBe('temperament-equal.scl');
  expect(String(downloads[0]?.contents)).toMatch(
    /^! temperament-equal\.scl\n!\nequal \(12 steps\)\n12\n/,
  );
});

test('a .scl file that repeats at 3/1 loads, setting the custom octave in the same edit step', async () => {
  const record = await showTemperament();

  pickFile('Tritave\n2\n5/3\n3/1\n');

  await waitFor(() => {
    expect(record.octave).toBe('3/1');
  });
  expect(record.custom).toEqual(['1/1', '5/3']);
  expect(record.applied).toHaveLength(1);
});

test('a custom temperament that repeats at 3/1 saves as a .scl file ending with 3/1', async () => {
  await showTemperament(undefined, ['1/1', '5/2'], '3/1');
  fireEvent.click(screen.getByRole('button', { name: /^Temperament/ }));
  fireEvent.click(screen.getByRole('option', { name: 'custom' }));

  chooseFromMore('Save as .scl file');

  expect(String(downloads[0]?.contents)).toMatch(/\n2\n!\n5\/2\n3\/1\n$/);
});

test('Save as .json file downloads the temperament shown as a .json file', async () => {
  await showTemperament();

  chooseFromMore('Save as .json file');

  expect(downloads[0]?.fileName).toBe('temperament-equal.json');
  const file: unknown = JSON.parse(String(downloads[0]?.contents));
  expect(file).toMatchObject({ name: 'equal (12 steps)', pitchNumber: 12 });
});

test('importing a .json file makes it the custom temperament, in one edit step', async () => {
  const record = await showTemperament();

  pickFile('{"name": "x", "pitchNumber": 2, "ratios": [1, 1.5, 2]}', 'x.json');

  await waitFor(() => {
    expect(record.custom).toEqual(['1/1', '1.5']);
  });
  expect(record.applied).toHaveLength(1);
});

test('a file that is neither .scl nor .json is not read', async () => {
  const record = await showTemperament();

  pickFile('1/1', 'tuning.txt');

  expect(await screen.findByText('Pick a .scl or .json file.')).toBeTruthy();
  expect(record.applied).toEqual([]);
});
