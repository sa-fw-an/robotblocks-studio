// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { BASE_ENGLISH, makeFindText, makeLanguageFiles, PluginsScreen } from '../src/index';
import type { PresetActions } from '../src/index';
import { WindowRoot } from '../src/window/WindowCover';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const english = makeLanguageFiles(BASE_ENGLISH, {});
const findText = makeFindText(english, english);

// Teachers' presets as plain text: a file is `preset <name>`, and switching is only noted.
function makeFakePresets(switched: string[]): PresetActions {
  return {
    save: (name) => `preset ${name}`,
    open: (text) => {
      if (!text.startsWith('preset ')) throw new Error('This is not a preset file');
      const name = text.slice('preset '.length);
      return { name, switchTo: () => switched.push(name) };
    },
  };
}

// The Plugins page with no plugins, noting the presets it switches to and each time it closes Settings.
function showPluginsPage() {
  const shown = { switchedPresets: [] as string[], settingsClosed: 0 };
  render(
    <WindowRoot>
      <PluginsScreen
        catalog={[]}
        on={[]}
        chosen={[]}
        usedByProject={[]}
        hiddenPlugins={new Set()}
        findText={findText}
        presets={[]}
        chosenPreset=""
        choosePreset={() => undefined}
        turnOn={() => undefined}
        turnOff={() => undefined}
        resetToPreset={() => undefined}
        presetFiles={makeFakePresets(shown.switchedPresets)}
        sectionNames={[]}
        openSection={() => undefined}
        closeSettings={() => (shown.settingsClosed += 1)}
      />
    </WindowRoot>,
  );
  return shown;
}

function openFromPluginsPage(action: string): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: action }));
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

test('"A teacher can save a preset file": Save as preset downloads it, named after the preset', () => {
  showPluginsPage();
  const downloads = catchDownloads();
  const dialog = openFromPluginsPage('Save as preset…');

  fireEvent.change(within(dialog).getByLabelText('Preset name'), { target: { value: 'Year 3' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save preset' }));

  expect(downloads.names).toEqual(['Year 3.json']);
  expect(within(dialog).getByRole('status').textContent).toBe(
    'Year 3 is saved. Share the file with your class.',
  );
});

test('"and another browser can open it": Open preset asks first, then switches and closes Settings', async () => {
  const shown = showPluginsPage();
  const dialog = openFromPluginsPage('Open preset…');

  chooseFile(dialog, 'preset Year 3');
  await waitFor(() => {
    expect(screen.getByText('Switch to Year 3? Your project stays open.')).toBeTruthy();
  });
  fireEvent.click(screen.getByRole('button', { name: 'Switch' }));

  expect(shown.switchedPresets).toEqual(['Year 3']);
  expect(shown.settingsClosed).toBe(1);
  expect(screen.queryByRole('dialog', { name: 'Open preset' })).toBeNull();
});

test('answering Cancel keeps the preset as it was', async () => {
  const shown = showPluginsPage();
  const dialog = openFromPluginsPage('Open preset…');

  chooseFile(dialog, 'preset Year 3');
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

  expect(shown.switchedPresets).toEqual([]);
  expect(screen.getByRole('dialog', { name: 'Open preset' })).toBeTruthy();
});

test('a file that is not a preset says so, and nothing switches', async () => {
  const shown = showPluginsPage();
  const dialog = openFromPluginsPage('Open preset…');

  chooseFile(dialog, '{"format": 1}');

  await waitFor(() => {
    expect(within(dialog).getByRole('alert').textContent).toBe("This isn't a preset file.");
  });
  expect(shown.switchedPresets).toEqual([]);
});

test('closing a preset dialog gives focus back to the button that opened it', () => {
  showPluginsPage();
  const opener = screen.getByRole('button', { name: 'Save as preset…' });
  opener.focus();

  const dialog = openFromPluginsPage('Save as preset…');
  fireEvent.keyDown(dialog, { key: 'Escape' });

  expect(screen.queryByRole('dialog', { name: 'Save as preset' })).toBeNull();
  expect(document.activeElement).toBe(opener);
});
