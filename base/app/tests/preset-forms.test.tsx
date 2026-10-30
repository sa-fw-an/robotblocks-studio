// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { showWindow } from './window-setup';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function openFromSettings(action: string): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  const settings = screen.getByRole('dialog', { name: 'Settings' });
  fireEvent.click(within(settings).getByRole('button', { name: action }));
  return screen.getByRole('dialog', { name: action.replace('…', '') });
}

// Downloads go through a link the browser clicks; the test keeps what would be saved.
function catchDownloads(): { names: string[] } {
  const downloads = { names: [] as string[] };
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.names.push(this.download);
  });
  return downloads;
}

function chooseFile(dialog: HTMLElement, text: string): void {
  const input = within(dialog).getByLabelText('Choose a preset file…');
  fireEvent.change(input, { target: { files: [new File([text], 'class.json')] } });
}

test('"A teacher can save a preset file": Save as preset downloads it, named after the preset', async () => {
  await showWindow();
  const downloads = catchDownloads();
  const dialog = openFromSettings('Save as preset…');

  fireEvent.change(within(dialog).getByLabelText('Preset name'), { target: { value: 'Year 3' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save preset' }));

  expect(downloads.names).toEqual(['Year 3.json']);
  expect(within(dialog).getByRole('status').textContent).toBe(
    'Year 3 is saved. Share the file with your class.',
  );
});

test('"and another browser can open it": Open preset asks first, then switches and closes Settings', async () => {
  const shown = await showWindow();
  const dialog = openFromSettings('Open preset…');

  chooseFile(dialog, 'preset Year 3');
  await waitFor(() => {
    expect(screen.getByText('Switch to Year 3? Your project stays open.')).toBeTruthy();
  });
  fireEvent.click(screen.getByRole('button', { name: 'Switch' }));

  expect(shown.switchedPresets).toEqual(['Year 3']);
  expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
});

test('answering Cancel keeps the preset as it was', async () => {
  const shown = await showWindow();
  const dialog = openFromSettings('Open preset…');

  chooseFile(dialog, 'preset Year 3');
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

  expect(shown.switchedPresets).toEqual([]);
  expect(screen.getByRole('dialog', { name: 'Open preset' })).toBeTruthy();
});

test('a file that is not a preset says so, and nothing switches', async () => {
  const shown = await showWindow();
  const dialog = openFromSettings('Open preset…');

  chooseFile(dialog, '{"format": 1}');

  await waitFor(() => {
    expect(within(dialog).getByRole('alert').textContent).toBe("This isn't a preset file.");
  });
  expect(shown.switchedPresets).toEqual([]);
});
