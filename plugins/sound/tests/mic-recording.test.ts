import { afterEach, expect, test, vi } from 'vitest';
import { startBrowserRecorder } from '../mic-recording';

/** A stand-in for the browser's recorder, which hands over all it heard once, just before it says it stopped. */
class FakeMediaRecorder extends EventTarget {
  static latest: FakeMediaRecorder;
  state = 'inactive';
  mimeType = 'audio/webm;codecs=opus';

  constructor() {
    super();
    FakeMediaRecorder.latest = this;
  }

  start(): void {
    this.state = 'recording';
  }

  // Also what the browser does by itself when the microphone is unplugged.
  stop(): void {
    if (this.state === 'inactive') throw new DOMException('Stopped', 'InvalidStateError');
    this.state = 'inactive';
    queueMicrotask(() => {
      const data = new Blob([new Uint8Array([1, 2, 3])]);
      this.dispatchEvent(Object.assign(new Event('dataavailable'), { data }));
      this.dispatchEvent(new Event('stop'));
    });
  }
}

const CLIP = { bytes: new Uint8Array([1, 2, 3]), type: 'audio/webm' };

function startRecorder() {
  vi.stubGlobal('MediaRecorder', FakeMediaRecorder);
  // The stand-in never looks at the stream.
  return startBrowserRecorder({} as MediaStream);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('stopping a recording gives back all of it', async () => {
  expect(await startRecorder().stop()).toEqual(CLIP);
});

test('a recording the unplugged microphone ended is kept, whether Stop comes at once or later', async () => {
  const stoppedAtOnce = startRecorder();
  FakeMediaRecorder.latest.stop();
  expect(await stoppedAtOnce.stop()).toEqual(CLIP);

  const stoppedLater = startRecorder();
  FakeMediaRecorder.latest.stop();
  await new Promise((resolve) => setTimeout(resolve));
  expect(await stoppedLater.stop()).toEqual(CLIP);
});
