import { letGo } from './microphone';
import type { RecordedClip } from './services';

/** A recording in progress. Stopping it gives back the clip. */
export type ClipRecorder = { stop(): Promise<RecordedClip> };

// The browser names the type with its codec, like `audio/webm;codecs=opus`; the asset store wants `audio/webm`.
const FALLBACK_TYPE = 'audio/webm';

async function toClip(chunks: Blob[], mimeType: string): Promise<RecordedClip> {
  const type = mimeType.split(';')[0] ?? '';
  const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
  return { bytes, type: type === '' ? FALLBACK_TYPE : type };
}

/** Records the stream with the browser's own MediaRecorder. */
export function startBrowserRecorder(stream: MediaStream): ClipRecorder {
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  recorder.addEventListener('dataavailable', (event) => chunks.push(event.data));
  // Listened for from the start, as an unplugged microphone stops the recorder by itself.
  const clip = new Promise<RecordedClip>((resolve) => {
    recorder.addEventListener('stop', () => {
      resolve(toClip(chunks, recorder.mimeType));
    });
  });
  recorder.start();
  return {
    stop: () => {
      if (recorder.state !== 'inactive') recorder.stop();
      return clip;
    },
  };
}

/** What the recording calls hold: the stream and recorder while recording. `isWanted` is false once
 * stopped, so a stream that arrives after Stop is let go at once. */
type RecordingState = {
  stream: MediaStream | undefined;
  recorder: ClipRecorder | undefined;
  isWanted: boolean;
};

/** The parts of the browser a recording uses, so a test can hand in fakes. */
type RecordingDevices = {
  askForStream(): Promise<MediaStream>;
  startRecorder(stream: MediaStream): ClipRecorder;
};

async function askAndRecord(devices: RecordingDevices, state: RecordingState): Promise<boolean> {
  let stream: MediaStream;
  try {
    stream = await devices.askForStream();
  } catch {
    // A refusal is an answer, not a fault: the tool says so and the user can upload instead.
    state.isWanted = false;
    return false;
  }
  if (!state.isWanted) {
    letGo(stream);
    return false;
  }
  try {
    state.recorder = devices.startRecorder(stream);
  } catch {
    // Some browsers can't record a microphone they do give: the same answer as none.
    state.isWanted = false;
    letGo(stream);
    return false;
  }
  state.stream = stream;
  return true;
}

// The microphone is let go as soon as the clip is made.
async function stopRecording(state: RecordingState): Promise<RecordedClip | undefined> {
  const { stream, recorder } = state;
  state.isWanted = false;
  state.stream = undefined;
  state.recorder = undefined;
  if (recorder === undefined) return undefined;
  try {
    return await recorder.stop();
  } finally {
    letGo(stream);
  }
}

/** The record calls of the `sound.mic` service. A recording asks for its own stream, so it never stops the mic blocks' readings. */
export function makeMicRecording(devices: RecordingDevices) {
  const state: RecordingState = { stream: undefined, recorder: undefined, isWanted: false };
  return {
    startRecording: () => {
      if (state.isWanted) return Promise.resolve(true);
      state.isWanted = true;
      return askAndRecord(devices, state);
    },
    stopRecording: () => stopRecording(state),
  };
}
