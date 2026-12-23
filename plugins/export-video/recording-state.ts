import { downloadFile } from '@rbs/plugin-api';
import type { PieceButtonState, PluginApi } from '@rbs/plugin-api';
import { extensionOf, findVideoType, startRecorder } from './live-recorder';
import type { LiveRecorder } from './live-recorder';
import { openRecordSource } from './record-sources';
import type { RecordSource } from './record-sources';

/** Where the live recording is: not recording, waiting for the browser to share the window, or recording. */
type RecordingPhase = 'idle' | 'starting' | 'recording';

/** The live recording of one started plugin, and the views that follow it. */
export type RecordingState = {
  phase: RecordingPhase;
  // `performance.now()` when the recording started, for the time shown beside Stop.
  startedAt: number;
  // Stops the recording and saves its file. Only set while recording.
  stop: () => void;
  listeners: Set<() => void>;
};

// A piece's view gets only its plugin's `api`, so each started plugin's recording is found by its `api`.
const states = new WeakMap<PluginApi, RecordingState>();

/** Makes the plugin's recording state. Call it once, in `start`. */
export function startRecordingState(api: PluginApi): void {
  states.set(api, { phase: 'idle', startedAt: 0, stop: () => {}, listeners: new Set() });
}

export function findRecording(api: PluginApi): RecordingState {
  const state = states.get(api);
  if (state === undefined) throw new Error('The export-video plugin has not started');
  return state;
}

function setPhase(state: RecordingState, phase: RecordingPhase): void {
  state.phase = phase;
  for (const listener of state.listeners) listener();
}

/** Hears each change of phase. Gives back a function that stops listening. */
export function listenToRecording(state: RecordingState, listener: () => void): () => void {
  state.listeners.add(listener);
  return () => state.listeners.delete(listener);
}

async function saveRecording(api: PluginApi, video: Blob): Promise<void> {
  if (video.size === 0) {
    api.notify('record.empty', { kind: 'warning' });
    return;
  }
  const fileName = `${api.text.find('record.fileName')}.${extensionOf(video.type)}`;
  downloadFile(fileName, new Uint8Array(await video.arrayBuffer()), video.type);
  api.notify('record.saved', { kind: 'success' });
}

async function finishRecording(
  api: PluginApi,
  state: RecordingState,
  source: RecordSource,
  recorder: LiveRecorder,
): Promise<void> {
  // The Stop button and the browser's own "Stop sharing" can both ask; the file is saved once.
  if (state.phase !== 'recording') return;
  setPhase(state, 'idle');
  const video = await recorder.finish();
  source.stop();
  await saveRecording(api, video);
}

// A browser can still refuse to record a stream; then nothing stays shared.
function tryRecorder(source: RecordSource, type: string): LiveRecorder | undefined {
  try {
    return startRecorder(source.stream, type);
  } catch {
    source.stop();
    return undefined;
  }
}

async function startRecording(api: PluginApi, state: RecordingState, type: string): Promise<void> {
  setPhase(state, 'starting');
  // Saying no to sharing the window is a choice, not a fault: the user hears that recording didn't start.
  const source = await openRecordSource(api).catch(() => undefined);
  // The plugin was switched off while the browser asked.
  if (state.phase !== 'starting') {
    source?.stop();
    return;
  }
  const recorder = source && tryRecorder(source, type);
  if (source === undefined || recorder === undefined) {
    setPhase(state, 'idle');
    api.notify('record.failed', { kind: 'warning' });
    return;
  }
  state.startedAt = performance.now();
  state.stop = () => void finishRecording(api, state, source, recorder);
  // The browser's own "Stop sharing" ends the pictures; the recording then stops and saves.
  source.stream.getVideoTracks()[0]?.addEventListener('ended', state.stop);
  setPhase(state, 'recording');
  api.notify('record.started');
}

/** The Record button's `act`: starts a recording, or stops and saves the one running. */
export function toggleRecording(api: PluginApi): void {
  const state = findRecording(api);
  const type = findVideoType();
  if (state.phase === 'starting' || type === undefined) return;
  if (state.phase === 'recording') state.stop();
  else void startRecording(api, state, type);
}

/** Stops and saves a recording still running, or gives up one about to start, as when the plugin is switched off. */
export function stopRecording(api: PluginApi): void {
  const state = findRecording(api);
  if (state.phase === 'recording') state.stop();
  else setPhase(state, 'idle');
}

function canRecord(): boolean {
  return findVideoType() !== undefined && 'captureStream' in HTMLCanvasElement.prototype;
}

/** The Record button's `watchButton`: hidden while recording, when the Stop beside it takes its place, and where the browser can't record. */
export function watchRecordButton(
  api: PluginApi,
  show: (state: PieceButtonState) => void,
): () => void {
  if (!canRecord()) {
    show({ kind: 'hidden' });
    return () => {};
  }
  const state = findRecording(api);
  const showPhase = () => {
    show(state.phase === 'recording' ? { kind: 'hidden' } : { kind: 'ready' });
  };
  showPhase();
  return listenToRecording(state, showPhase);
}
