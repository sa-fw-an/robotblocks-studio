import type { EngineApi } from '@rbs/plugin-api';

// A JPEG at 80% keeps a snapshot small enough to pass around as a value.
const SNAPSHOT_TYPE = 'image/jpeg';
const SNAPSHOT_QUALITY = 0.8;

/** The open camera as the plugin reads it: a picture of what it sees now, as a `data:` URL. */
type CameraInput = { snapshot(): string; close(): void };

/** The parts of the browser the camera uses, so a test can hand in fakes. */
export type CameraDevices = {
  // Rejects when the user says no, or there is no camera.
  askForStream(): Promise<MediaStream>;
  watch(stream: MediaStream): Promise<CameraInput>;
};

/** The real browser parts: a video element that is never on the page, so video stays on this device. */
export const browserCameraDevices: CameraDevices = {
  askForStream: () => navigator.mediaDevices.getUserMedia({ video: true }),
  async watch(stream) {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    // One canvas for every snapshot, as a `show` loop takes one each pass.
    const canvas = document.createElement('canvas');
    return {
      snapshot: () => {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d')?.drawImage(video, 0, 0);
        return canvas.toDataURL(SNAPSHOT_TYPE, SNAPSHOT_QUALITY);
      },
      close: () => {
        video.srcObject = null;
      },
    };
  },
};

/** The one camera: opened on Play when a project uses it, read as snapshots, let go on Stop. */
export type Camera = {
  // False only when the user says no or there is no camera.
  open(): Promise<boolean>;
  // Empty text while closed, refused or in a headless render: no picture.
  snapshot(): string;
  close(): void;
};

/** Stops every track of a stream, so the camera's light goes off. */
export function letGo(stream: MediaStream | undefined): void {
  for (const track of stream?.getTracks() ?? []) track.stop();
}

// What the camera holds between calls. `isWanted` is false once `close` is called, so a camera
// the user allows after Stop is let go at once.
type CameraState = {
  stream: MediaStream | undefined;
  input: CameraInput | undefined;
  opening: Promise<boolean> | undefined;
  isWanted: boolean;
};

/** Asks the browser for the camera. Undefined when the user says no or there is no camera. */
export async function askForStream(devices: CameraDevices): Promise<MediaStream | undefined> {
  try {
    return await devices.askForStream();
  } catch {
    // A refusal is an answer, not a fault: snapshots are empty and the run goes on.
    return undefined;
  }
}

// Stop may come while the user is still answering, or while the video starts: then let go at once.
async function keepAndWatch(
  devices: CameraDevices,
  state: CameraState,
  stream: MediaStream,
): Promise<CameraInput | undefined> {
  if (!state.isWanted) {
    letGo(stream);
    return undefined;
  }
  state.stream = stream;
  const input = await devices.watch(stream);
  // `close` let go of the stream while the video started, even if a new Play wants it again.
  if (state.stream === stream) return input;
  input.close();
  return undefined;
}

async function ask(devices: CameraDevices, state: CameraState): Promise<boolean> {
  const stream = await askForStream(devices);
  if (stream === undefined) return false;
  const input = await keepAndWatch(devices, state, stream);
  if (input !== undefined) state.input = input;
  return true;
}

/** Asks for the camera, takes one still photo and lets the camera go at once. Undefined when refused. */
export async function takePhoto(devices: CameraDevices): Promise<string | undefined> {
  const stream = await askForStream(devices);
  if (stream === undefined) return undefined;
  try {
    const input = await devices.watch(stream);
    const photo = input.snapshot();
    input.close();
    return photo;
  } finally {
    letGo(stream);
  }
}

export function makeCamera(devices: CameraDevices, engine: Pick<EngineApi, 'isRendering'>): Camera {
  const state: CameraState = {
    stream: undefined,
    input: undefined,
    opening: undefined,
    isWanted: false,
  };
  function open(): Promise<boolean> {
    state.isWanted = true;
    if (state.input !== undefined) return Promise.resolve(true);
    // A second Play while the user is still answering waits for the same answer.
    if (state.opening !== undefined) return state.opening;
    // Done asking, even if the video fails to start, so the next Play may ask again.
    const opening = ask(devices, state).finally(() => {
      if (state.opening === opening) state.opening = undefined;
    });
    state.opening = opening;
    return opening;
  }
  function close(): void {
    state.isWanted = false;
    // This stream is let go while its video may still start, so the next Play asks for a new one.
    if (state.stream !== undefined) state.opening = undefined;
    letGo(state.stream);
    state.input?.close();
    state.stream = undefined;
    state.input = undefined;
  }
  function snapshot(): string {
    // An export must not depend on what the camera sees now.
    if (engine.isRendering()) return '';
    return state.input?.snapshot() ?? '';
  }
  return { open, snapshot, close };
}
