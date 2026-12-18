import { vi } from 'vitest';

/** A stand-in for one track of a stream, which remembers being stopped. */
export class FakeTrack extends EventTarget {
  isStopped = false;
  constructor(readonly kind: 'video' | 'audio') {
    super();
  }
  stop(): void {
    this.isStopped = true;
  }
}

/** A stand-in for a browser stream of pictures and sound. */
export class FakeStream {
  constructor(readonly tracks: FakeTrack[]) {}
  getTracks(): FakeTrack[] {
    return this.tracks;
  }
  getVideoTracks(): FakeTrack[] {
    return this.tracks.filter((track) => track.kind === 'video');
  }
  getAudioTracks(): FakeTrack[] {
    return this.tracks.filter((track) => track.kind === 'audio');
  }
  addTrack(track: FakeTrack): void {
    this.tracks.push(track);
  }
}

/** The pieces each stand-in recorder hands over when it stops. Change it to test an empty recording. */
export const recorded = { pieces: [new Blob(['frames'])] };

/** Every stand-in recorder made, newest last. */
export const recorders: FakeMediaRecorder[] = [];

/** A stand-in for the browser's MediaRecorder that records WebM only and hands over `recorded.pieces` when it stops. */
export class FakeMediaRecorder extends EventTarget {
  static isTypeSupported(type: string): boolean {
    return type === 'video/webm';
  }
  state: 'inactive' | 'recording' = 'inactive';
  readonly mimeType: string;
  pieceMilliseconds = 0;
  constructor(
    readonly stream: FakeStream,
    options: { mimeType: string },
  ) {
    super();
    this.mimeType = options.mimeType;
    recorders.push(this);
  }
  start(pieceMilliseconds: number): void {
    this.state = 'recording';
    this.pieceMilliseconds = pieceMilliseconds;
  }
  stop(): void {
    this.state = 'inactive';
    for (const data of recorded.pieces) {
      this.dispatchEvent(Object.assign(new Event('dataavailable'), { data }));
    }
    this.dispatchEvent(new Event('stop'));
  }
}

/** What the stand-in browser was asked and handed out while a test ran. */
export type FakeBrowser = {
  windowStreams: FakeStream[];
  stageStreams: FakeStream[];
  // The screen frames waiting to run, as `requestAnimationFrame` booked them.
  frames: (() => void)[];
  downloads: string[];
};

// Each test gets a fresh window share, so its tracks' stops can be checked.
function fakeDisplayMedia(browser: FakeBrowser, isRefused: boolean) {
  return () => {
    if (isRefused) return Promise.reject(new Error('NotAllowedError'));
    const stream = new FakeStream([new FakeTrack('video'), new FakeTrack('audio')]);
    browser.windowStreams.push(stream);
    return Promise.resolve(stream);
  };
}

// The canvas parts the stage recording uses. The stand-in stage paints nothing, so any context does.
function fakeCanvas(browser: FakeBrowser): void {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    value: () => ({}),
    configurable: true,
  });
  Object.defineProperty(HTMLCanvasElement.prototype, 'captureStream', {
    value: () => {
      const stream = new FakeStream([new FakeTrack('video')]);
      browser.stageStreams.push(stream);
      return stream;
    },
    configurable: true,
  });
}

/** Swaps the browser's recording parts for stand-ins. `isRefused` makes the user say no to sharing the window. */
export function fakeRecordingBrowser({ isRefused = false } = {}): FakeBrowser {
  const browser: FakeBrowser = { windowStreams: [], stageStreams: [], frames: [], downloads: [] };
  recorded.pieces = [new Blob(['frames'])];
  recorders.length = 0;
  vi.stubGlobal('MediaRecorder', FakeMediaRecorder);
  vi.stubGlobal('requestAnimationFrame', (frame: () => void) => browser.frames.push(frame));
  Object.defineProperty(navigator, 'mediaDevices', {
    value: { getDisplayMedia: fakeDisplayMedia(browser, isRefused) },
    configurable: true,
  });
  fakeCanvas(browser);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    browser.downloads.push(this.download);
  });
  return browser;
}
