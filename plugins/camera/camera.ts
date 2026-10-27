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
    return {
      snapshot: () => {
        const canvas = document.createElement('canvas');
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
  open(): Promise<boolean>;
  // Empty text while closed or refused: no picture.
  snapshot(): string;
  close(): void;
};

function letGo(stream: MediaStream | undefined): void {
  for (const track of stream?.getTracks() ?? []) track.stop();
}

// What the camera holds between calls. `isWanted` is false once `close` is called, so a camera
// the user allows after Stop is let go at once.
type CameraState = {
  stream: MediaStream | undefined;
  input: CameraInput | undefined;
  isWanted: boolean;
};

async function askForStream(devices: CameraDevices): Promise<MediaStream | undefined> {
  try {
    return await devices.askForStream();
  } catch {
    // A refusal is an answer, not a fault: snapshots are empty and the run goes on (04 §11.6).
    return undefined;
  }
}

// Stop may come while the user is still answering; then the camera is let go at once.
function keepIfWanted(state: CameraState, stream: MediaStream): boolean {
  if (!state.isWanted) letGo(stream);
  else state.stream = stream;
  return state.isWanted;
}

/** Makes the camera. */
export function makeCamera(devices: CameraDevices): Camera {
  const state: CameraState = { stream: undefined, input: undefined, isWanted: false };
  async function open(): Promise<boolean> {
    state.isWanted = true;
    if (state.input !== undefined) return true;
    const stream = await askForStream(devices);
    if (stream === undefined || !keepIfWanted(state, stream)) return false;
    state.input = await devices.watch(stream);
    return true;
  }
  function close(): void {
    state.isWanted = false;
    letGo(state.stream);
    state.input?.close();
    state.stream = undefined;
    state.input = undefined;
  }
  return { open, snapshot: () => state.input?.snapshot() ?? '', close };
}
