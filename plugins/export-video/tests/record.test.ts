// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import type { PieceButtonState } from '@rbs/plugin-api';
import { recordWhatSetting } from '../record-setting';
import { findRecording, toggleRecording, watchRecordButton } from '../recording-state';
import { FakeMediaRecorder, fakeRecordingBrowser, recorded, recorders } from './fake-recording';
import { startRecording } from './start-recording';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function recordUntilStarted(api: Parameters<typeof toggleRecording>[0]) {
  toggleRecording(api);
  await vi.waitFor(() => {
    expect(findRecording(api).phase).toBe('recording');
  });
}

test("the plugin adds a Record button to the stage window's header, and a light to the status bar", async () => {
  const { kernel } = await startRecording();

  expect(kernel.registry.pieces.get('export-video.record')).toMatchObject({
    space: 'stage.buttons',
    label: 'export-video.record.label',
  });
  expect(kernel.registry.pieces.get('export-video.recording')?.space).toBe('status.bar');
});

test('Record films the window with its sound, and pressing it again saves a WebM file', async () => {
  const browser = fakeRecordingBrowser();
  const { api, notified } = await startRecording();

  await recordUntilStarted(api);
  toggleRecording(api);
  await vi.waitFor(() => {
    expect(browser.downloads).toEqual(['export-video.record.fileName.webm']);
  });

  expect(recorders[0]?.stream).toBe(browser.windowStreams[0]);
  expect(notified).toEqual(['export-video.record.started', 'export-video.record.saved']);
});

test('stopping a recording stops every track of what it filmed', async () => {
  const browser = fakeRecordingBrowser();
  const { api } = await startRecording();

  await recordUntilStarted(api);
  toggleRecording(api);
  await vi.waitFor(() => {
    expect(browser.downloads).toHaveLength(1);
  });

  const tracks = browser.windowStreams[0]?.tracks ?? [];
  expect(tracks.map((track) => track.isStopped)).toEqual([true, true]);
});

test('with "only the stage" set, Record paints the stage each screen frame and films that', async () => {
  const browser = fakeRecordingBrowser();
  const { api, painted } = await startRecording();
  api.settings.change(recordWhatSetting, 'stage');

  await recordUntilStarted(api);
  browser.frames.shift()?.();

  expect(recorders[0]?.stream).toBe(browser.stageStreams[0]);
  expect(browser.windowStreams).toEqual([]);
  expect(painted.count).toBe(2);
});

test('a browser that cannot share the window, like a phone, films the stage instead', async () => {
  const browser = fakeRecordingBrowser();
  Reflect.deleteProperty(navigator, 'mediaDevices');
  const { api } = await startRecording();

  await recordUntilStarted(api);

  expect(recorders[0]?.stream).toBe(browser.stageStreams[0]);
});

test('the browser\'s own "Stop sharing" stops the recording and saves it', async () => {
  const browser = fakeRecordingBrowser();
  const { api } = await startRecording();

  await recordUntilStarted(api);
  browser.windowStreams[0]?.getVideoTracks()[0]?.dispatchEvent(new Event('ended'));

  await vi.waitFor(() => {
    expect(browser.downloads).toHaveLength(1);
  });
  expect(findRecording(api).phase).toBe('idle');
});

test('an empty recording saves no file and says so', async () => {
  const browser = fakeRecordingBrowser();
  const { api, notified } = await startRecording();
  recorded.pieces = [];

  await recordUntilStarted(api);
  toggleRecording(api);
  await vi.waitFor(() => {
    expect(notified).toContain('export-video.record.empty');
  });

  expect(browser.downloads).toEqual([]);
});

test('saying no to sharing the window says recording did not start', async () => {
  fakeRecordingBrowser({ isRefused: true });
  const { api, notified } = await startRecording();

  toggleRecording(api);
  await vi.waitFor(() => {
    expect(notified).toEqual(['export-video.record.failed']);
  });

  expect(findRecording(api).phase).toBe('idle');
});

test('a second press while the browser asks what to share starts nothing more', async () => {
  fakeRecordingBrowser();
  const { api } = await startRecording();

  toggleRecording(api);
  toggleRecording(api);
  await vi.waitFor(() => {
    expect(findRecording(api).phase).toBe('recording');
  });

  expect(recorders).toHaveLength(1);
});

test('switching the plugin off saves the recording that is running', async () => {
  const browser = fakeRecordingBrowser();
  const { kernel, api } = await startRecording();

  await recordUntilStarted(api);
  kernel.stopPlugins();

  await vi.waitFor(() => {
    expect(browser.downloads).toHaveLength(1);
  });
});

test('switching the plugin off while the browser asks what to share starts no recording', async () => {
  const browser = fakeRecordingBrowser();
  const { kernel, api } = await startRecording();

  toggleRecording(api);
  kernel.stopPlugins();
  await vi.waitFor(() => {
    expect(browser.windowStreams[0]?.tracks.map((track) => track.isStopped)).toEqual([true, true]);
  });

  expect(findRecording(api).phase).toBe('idle');
  expect(recorders).toHaveLength(0);
});

test('a recorder that cannot start stops sharing the window, says so, and can be tried again', async () => {
  const browser = fakeRecordingBrowser();
  const { api, notified } = await startRecording();
  vi.spyOn(FakeMediaRecorder.prototype, 'start').mockImplementationOnce(() => {
    throw new Error('NotSupportedError');
  });

  toggleRecording(api);
  await vi.waitFor(() => {
    expect(notified).toEqual(['export-video.record.failed']);
  });

  expect(browser.windowStreams[0]?.tracks.map((track) => track.isStopped)).toEqual([true, true]);
  expect(findRecording(api).phase).toBe('idle');
});

test('the Record button hides while recording, where Stop takes its place, and shows again after', async () => {
  fakeRecordingBrowser();
  const { api } = await startRecording();
  const shown: PieceButtonState['kind'][] = [];
  watchRecordButton(api, (state) => shown.push(state.kind));

  await recordUntilStarted(api);
  toggleRecording(api);

  expect(shown).toEqual(['ready', 'ready', 'hidden', 'ready']);
});

test('the Record button hides in a browser that cannot record video', async () => {
  const { api } = await startRecording();
  const shown: PieceButtonState['kind'][] = [];

  watchRecordButton(api, (state) => shown.push(state.kind));

  expect(shown).toEqual(['hidden']);
});
