// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import { makeServicePlugin } from '../../../base/kernel/tests/test-plugins';
import type { SoundOutputService } from '../../sound/services';
import { recordWhatSetting } from '../record-setting';
import { findRecording, toggleRecording } from '../recording-state';
import { FakeStream, FakeTrack, fakeRecordingBrowser, recorders } from './fake-recording';
import { startRecording } from './start-recording';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// A stand-in sound plugin: its stream holds one sound track, and it notes when it is let go.
function soundStandIn() {
  const soundTrack = new FakeTrack('audio');
  const sound = { soundTrack, isReleased: false };
  const output: SoundOutputService = {
    captureStream: () => ({
      stream: new FakeStream([soundTrack]) as unknown as MediaStream, // A fake: only its tracks are read.
      release: () => {
        sound.isReleased = true;
      },
    }),
  };
  const entry = makeServicePlugin('sound', { 'sound.output': output });
  return { entry, sound };
}

test('a stage recording films the sound of the run too, and lets go of it when it stops', async () => {
  const browser = fakeRecordingBrowser();
  const { entry, sound } = soundStandIn();
  const { api } = await startRecording([entry]);
  api.settings.change(recordWhatSetting, 'stage');
  toggleRecording(api);
  await vi.waitFor(() => {
    expect(findRecording(api).phase).toBe('recording');
  });

  toggleRecording(api);

  expect(browser.stageStreams[0]?.getAudioTracks()).toEqual([sound.soundTrack]);
  expect(recorders[0]?.stream).toBe(browser.stageStreams[0]);
  await vi.waitFor(() => {
    expect(sound.isReleased).toBe(true);
  });
});
