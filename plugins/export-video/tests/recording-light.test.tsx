// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { clockText, RecordingControls, RecordingStatus } from '../recording-light';
import { findRecording, toggleRecording } from '../recording-state';
import { fakeRecordingBrowser } from './fake-recording';
import { startRecording } from './start-recording';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('a recording time shows as minutes and seconds', () => {
  expect(clockText(0)).toBe('0:00');
  expect(clockText(65.4)).toBe('1:05');
  expect(clockText(600)).toBe('10:00');
});

test('nothing shows while nothing is recording', async () => {
  const { api } = await startRecording();

  const { container } = render(<RecordingControls api={api} />);

  expect(container.innerHTML).toBe('');
});

test('while recording, the light shows the time so far and a Stop button that saves', async () => {
  const browser = fakeRecordingBrowser();
  const { api } = await startRecording();
  render(<RecordingControls api={api} />);

  await act(async () => {
    toggleRecording(api);
    await vi.waitFor(() => {
      expect(findRecording(api).phase).toBe('recording');
    });
  });
  const light = screen.getByRole('group', { name: 'export-video.record.recording' });
  expect(light.textContent).toContain('0:00');

  fireEvent.click(screen.getByRole('button', { name: 'export-video.record.stop' }));
  await vi.waitFor(() => {
    expect(browser.downloads).toHaveLength(1);
  });
});

test('the time counts up once a second', async () => {
  fakeRecordingBrowser();
  const { api } = await startRecording();
  toggleRecording(api);
  await vi.waitFor(() => {
    expect(findRecording(api).phase).toBe('recording');
  });
  vi.useFakeTimers({ toFake: ['setInterval', 'performance'] });
  findRecording(api).startedAt = performance.now();
  render(<RecordingControls api={api} />);

  act(() => {
    vi.advanceTimersByTime(3000);
  });

  expect(screen.getByText('0:03').textContent).toBe('0:03');
});

test('the status bar says Recording only while a recording runs', async () => {
  fakeRecordingBrowser();
  const { api } = await startRecording();
  const { container } = render(<RecordingStatus api={api} />);
  expect(container.innerHTML).toBe('');

  await act(async () => {
    toggleRecording(api);
    await vi.waitFor(() => {
      expect(findRecording(api).phase).toBe('recording');
    });
  });

  expect(screen.getByText('export-video.record.recording')).toBeTruthy();
});
