import { isPlainObject } from '@rbs/plugin-api';
import type { PluginApi, SentMessage } from '@rbs/plugin-api';

/** Sent by the record notation block: its thread's notes from now on are saved by the save blocks. */
export const RECORDING_STARTED = 'score.recordingStarted';

// The messages a score is read from: what each thread played and changed. Thread starts are heard apart.
const NOTE_MESSAGES = [
  RECORDING_STARTED,
  'music.notePlayed',
  'music.keyChanged',
  'music.meterChanged',
  'music.tempoChanged',
];

/** The messages the live run sent since it started, which the save blocks read as sheet music. */
export type HeardRun = { messages: SentMessage[]; isOver: boolean };

function hearThreadStart(heard: HeardRun, message: SentMessage): void {
  // A run's first threads start before `run.started` is sent, so the first start after a run ends begins a new one.
  if (heard.isOver) {
    heard.messages = [];
    heard.isOver = false;
  }
  heard.messages.push(message);
}

/** Starts keeping the live run's messages. A headless render's messages never reach listeners, so an export keeps nothing. */
export function startHeardRun(api: PluginApi): HeardRun {
  const heard: HeardRun = { messages: [], isOver: true };
  api.messages.on('run.threadStarted', (message) => {
    hearThreadStart(heard, message);
  });
  for (const name of NOTE_MESSAGES) {
    api.messages.on(name, (message) => heard.messages.push(message));
  }
  for (const name of ['run.finished', 'run.stopped', 'run.passEnded']) {
    api.messages.on(name, () => {
      heard.isOver = true;
    });
  }
  return heard;
}

function threadOf(message: SentMessage): number | undefined {
  const thread = isPlainObject(message.data) ? message.data.thread : undefined;
  return typeof thread === 'number' ? thread : undefined;
}

// A note counts once its thread's record notation block has run, at the same run time or before.
function isRecorded(note: SentMessage, starts: readonly SentMessage[]): boolean {
  const noteTime = note.runTime ?? 0;
  return starts.some(
    (start) => threadOf(start) === threadOf(note) && (start.runTime ?? 0) <= noteTime,
  );
}

// Threads are counted by their start messages, so every one is kept, even of a thread started later.
/** The kept messages sent before this run time. Once any thread records notation, only recorded notes are kept. */
export function messagesBefore(heard: HeardRun, runTime: number): SentMessage[] {
  const before = heard.messages.filter(
    (message) => message.name === 'run.threadStarted' || (message.runTime ?? 0) < runTime,
  );
  const starts = before.filter((message) => message.name === RECORDING_STARTED);
  if (starts.length === 0) return before;
  return before.filter(
    (message) => message.name !== 'music.notePlayed' || isRecorded(message, starts),
  );
}
