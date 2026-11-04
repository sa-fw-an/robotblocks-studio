// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FileOpener, OpenerResult } from '@rbs/plugin-api';
import { makeEmptyProject } from '@rbs/program';
import { addSwim } from './test-base';
import { showWindow } from './window-setup';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// The browser's plain file picker, picking this file as soon as it opens. It keeps the endings it offered.
function pickFileWhenAsked(file: File): string[] {
  const offered: string[] = [];
  vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (
    this: HTMLInputElement,
  ) {
    offered.push(this.accept);
    Object.defineProperty(this, 'files', { value: [file] });
    this.dispatchEvent(new Event('change'));
  });
  return offered;
}

// An opener for one ending that always gives this result, and keeps the name of each file it was asked about.
function makeOpener(ending: string, result: OpenerResult) {
  const asked: string[] = [];
  const opener: FileOpener = {
    extensions: [ending],
    open: (file) => {
      asked.push(file.name);
      return Promise.resolve(result);
    },
  };
  return { opener, asked };
}

async function showWindowWithOpeners(openers: FileOpener[]) {
  const shown = await showWindow();
  await shown.projectStorage.openLastProject();
  for (const opener of openers) shown.kernel.apiFor('sea').files.addOpener(opener);
  return shown;
}

function pressCtrlO(): void {
  fireEvent.keyDown(document.body, { key: 'o', ctrlKey: true });
}

const WAVE_FILE = new File([new Uint8Array([1, 2])], 'Big.WAVE');

test("Ctrl+O's picker offers our project files and every file opener's endings", async () => {
  const wave = makeOpener('.wave', { kind: 'handled' });
  await showWindowWithOpeners([wave.opener]);
  const offered = pickFileWhenAsked(WAVE_FILE);

  pressCtrlO();

  await waitFor(() => {
    expect(offered).toEqual(['.rbs,.json,.wave']);
  });
});

test("Chrome's file picker offers the file openers' endings too", async () => {
  const wave = makeOpener('.wave', { kind: 'handled' });
  await showWindowWithOpeners([wave.opener]);
  const cancelled = () => Promise.reject(new DOMException('Closed', 'AbortError'));
  const showOpenFilePicker = vi.fn(cancelled);
  vi.stubGlobal('showOpenFilePicker', showOpenFilePicker);
  vi.stubGlobal('showSaveFilePicker', cancelled);

  pressCtrlO();

  await waitFor(() => {
    expect(showOpenFilePicker).toHaveBeenCalledWith({
      types: [
        {
          description: 'Files RobotBlocks can open',
          accept: {
            'application/zip': ['.rbs'],
            'application/json': ['.json'],
            'application/octet-stream': ['.wave'],
          },
        },
      ],
    });
  });
});

test("a file goes to the opener for its ending, whatever the ending's case", async () => {
  const wave = makeOpener('.wave', { kind: 'handled' });
  const coral = makeOpener('.coral', { kind: 'handled' });
  await showWindowWithOpeners([coral.opener, wave.opener]);
  pickFileWhenAsked(WAVE_FILE);

  pressCtrlO();

  await waitFor(() => {
    expect(wave.asked).toEqual(['Big.WAVE']);
  });
  expect(coral.asked).toEqual([]);
});

test('when two openers read an ending, the first that has no problem opens the file', async () => {
  const fussy = makeOpener('.wave', { kind: 'problem', key: 'broken' });
  const happy = makeOpener('.wave', { kind: 'handled' });
  const { notifications } = await showWindowWithOpeners([fussy.opener, happy.opener]);
  pickFileWhenAsked(WAVE_FILE);

  pressCtrlO();

  await waitFor(() => {
    expect(happy.asked).toEqual(['Big.WAVE']);
  });
  expect(fussy.asked).toEqual(['Big.WAVE']);
  expect(notifications.read()).toEqual([]);
});

test("when every opener has a problem, the first one's words show in an error notification", async () => {
  const broken = makeOpener('.wave', { kind: 'problem', key: 'broken' });
  const tide = makeOpener('.wave', { kind: 'problem', key: 'tide' });
  const { program } = await showWindowWithOpeners([broken.opener, tide.opener]);
  const before = program.read();
  pickFileWhenAsked(WAVE_FILE);

  pressCtrlO();

  const notification = (await screen.findByText("Couldn't open the file. Broken")).closest(
    '.rbs-notification',
  );
  expect(notification?.getAttribute('data-kind')).toBe('error');
  expect(program.read()).toBe(before);
});

test('a file with an ending no plugin reads is not a RobotBlocks project', async () => {
  const wave = makeOpener('.wave', { kind: 'handled' });
  await showWindowWithOpeners([wave.opener]);
  pickFileWhenAsked(new File([new Uint8Array([1])], 'photo.png'));

  pressCtrlO();

  const words = "Couldn't open the file. This isn't a RobotBlocks project.";
  expect(await screen.findByText(words)).toBeDefined();
  expect(wave.asked).toEqual([]);
});

test("an opener's project opens like a project file, asking Replace or merge, with the opener's title", async () => {
  const project = makeEmptyProject({ id: 'p_wave', title: '', now: '', appVersion: '0.1.0' });
  const text = JSON.stringify(project);
  const wave = makeOpener('.wave', { kind: 'project', text, title: 'Big wave' });
  const { program } = await showWindowWithOpeners([wave.opener]);
  program.apply(addSwim('b1'));
  pickFileWhenAsked(WAVE_FILE);

  pressCtrlO();
  const question = await screen.findByRole('alertdialog', { name: 'Replace or merge?' });
  expect(question.textContent).toContain('Big wave');
  fireEvent.click(within(question).getByRole('button', { name: 'Replace' }));

  await waitFor(() => {
    expect(program.read().title).toBe('Big wave');
  });
  expect(program.read().id).toBe('p_wave');
});

// Our own empty project's text, as an opener that made it would give it.
function madeProjectText(): string {
  const project = makeEmptyProject({ id: 'p_wave', title: '', now: '', appVersion: '0.1.0' });
  return JSON.stringify(project);
}

test("an opener's own lines go in the open report once its project opens", async () => {
  const reportLines = ['This wave had 2 strange blocks.'];
  const wave = makeOpener('.wave', { kind: 'project', text: madeProjectText(), reportLines });
  const { program, openReport } = await showWindowWithOpeners([wave.opener]);
  pickFileWhenAsked(WAVE_FILE);

  pressCtrlO();

  await waitFor(() => {
    expect(program.read().id).toBe('p_wave');
  });
  await waitFor(() => {
    expect(openReport.readPluginLines()).toEqual(reportLines);
  });
});

test('an opener without lines of its own leaves the open report as the open check made it', async () => {
  const wave = makeOpener('.wave', { kind: 'project', text: madeProjectText() });
  const { program, openReport } = await showWindowWithOpeners([wave.opener]);
  pickFileWhenAsked(WAVE_FILE);

  pressCtrlO();

  await waitFor(() => {
    expect(program.read().id).toBe('p_wave');
  });
  expect(openReport.readPluginLines()).toEqual([]);
});
