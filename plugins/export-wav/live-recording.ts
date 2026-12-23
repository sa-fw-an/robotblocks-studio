import { downloadFile } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { CapturedSound, SoundOutputService } from '../sound/services';
import { longestSeconds } from './longest-seconds';
import { canListen, openListener } from './sound-listener';
import type { SoundListener } from './sound-listener';
import { TAIL_SECONDS } from './sound-pieces';

const MILLISECONDS = 1000;

/** Where the recording is. The listener opens, then waits while Play gets ready, so the file starts with the first sound. */
type Phase = 'idle' | 'opening' | 'waiting' | 'recording';

type LiveRecording = {
  phase: Phase;
  listener: SoundListener | undefined;
  captured: CapturedSound | undefined;
  // Stops the recording after the last notes, or at the longest time.
  timer: number | undefined;
  followers: Set<() => void>;
};

// A piece's view gets only its plugin's `api`, so the recording is found by it.
const recordings = new WeakMap<PluginApi, LiveRecording>();

function find(api: PluginApi): LiveRecording {
  const recording = recordings.get(api);
  if (recording === undefined) throw new Error('The export-wav plugin has not started');
  return recording;
}

function setPhase(api: PluginApi, phase: Phase): void {
  const recording = find(api);
  recording.phase = phase;
  for (const listener of recording.followers) listener();
}

/** Where the recording is now, for the light in the toolbar. */
export function readPhase(api: PluginApi): Phase {
  return find(api).phase;
}

/** Hears each change of phase. Gives back a function that stops listening. */
export function followPhase(api: PluginApi, listener: () => void): () => void {
  const { followers } = find(api);
  followers.add(listener);
  return () => followers.delete(listener);
}

function stopAfter(api: PluginApi, seconds: number): void {
  const recording = find(api);
  window.clearTimeout(recording.timer);
  recording.timer = window.setTimeout(() => {
    stopRecording(api);
  }, seconds * MILLISECONDS);
}

function save(api: PluginApi, wav: Blob): void {
  const { title } = api.program.read();
  const name = title === '' ? api.text.find('live.fileName') : title;
  downloadFile(`${name}.wav`, wav, 'audio/wav');
  api.notify('live.saved', { kind: 'success' });
}

function startListening(api: PluginApi): void {
  const recording = find(api);
  recording.captured = api.services.get<SoundOutputService>('sound.output').captureStream();
  recording.listener?.start(recording.captured.stream);
  setPhase(api, 'recording');
  stopAfter(api, longestSeconds());
  api.announce('live.started');
}

// A finished listener still holds every sample it heard, about 10 MB a minute.
function letGo(recording: LiveRecording): void {
  recording.listener = undefined;
  recording.captured = undefined;
}

/** Stops the run and the recording, and saves the file. Does nothing while nothing records. */
export function stopRecording(api: PluginApi): void {
  const recording = find(api);
  if (recording.phase !== 'recording') return;
  window.clearTimeout(recording.timer);
  // The phase changes first, so the run's own stop doesn't save a second file.
  setPhase(api, 'idle');
  api.tools.stop();
  const wav = recording.listener?.finish();
  recording.captured?.release();
  letGo(recording);
  if (wav !== undefined) save(api, wav);
}

/** Plays the project from the start and records what is heard, until the program ends or is stopped. */
export async function recordLive(api: PluginApi): Promise<void> {
  if (readPhase(api) !== 'idle') return;
  if (!canListen()) {
    api.notify('live.cannotRecord', { kind: 'warning' });
    return;
  }
  const recording = find(api);
  // The phase changes first, so a second press opens no second listener.
  setPhase(api, 'opening');
  const listener = await openListener().catch(() => undefined);
  if (listener === undefined) {
    setPhase(api, 'idle');
    api.notify('live.cannotRecord', { kind: 'warning' });
    return;
  }
  recording.listener = listener;
  setPhase(api, 'waiting');
  const hasPlayStack = await api.tools.play();
  // The run's start moves the phase on, so still waiting means that nothing started.
  if (recording.phase !== 'waiting') return;
  listener.finish();
  letGo(recording);
  setPhase(api, 'idle');
  if (!hasPlayStack) api.notify('live.nothingPlays', { kind: 'warning' });
}

/** Makes the plugin's recording and follows the run with it. Call it once, in `start`. */
export function followRuns(api: PluginApi): void {
  recordings.set(api, {
    phase: 'idle',
    listener: undefined,
    captured: undefined,
    timer: undefined,
    followers: new Set(),
  });
  api.messages.on('run.started', () => {
    if (readPhase(api) === 'waiting') startListening(api);
  });
  api.messages.on('run.stopped', () => {
    stopRecording(api);
  });
  api.messages.on('run.finished', () => {
    if (readPhase(api) === 'recording') stopAfter(api, TAIL_SECONDS);
  });
}
