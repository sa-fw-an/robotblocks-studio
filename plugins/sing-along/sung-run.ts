import { isPlainObject } from '@rbs/plugin-api';
import type { PluginApi, SentMessage } from '@rbs/plugin-api';
import type { ScoreService, SungNote } from '../score/services';

/** One thread's notes, in the order it played them. The ones after `heard` are played but not heard yet. */
export type SungThread = {
  // Its stack and turn, so a render's threads can be matched with a live run's.
  key: string;
  stack: string;
  // How many threads of its stack started before it.
  turn: number;
  name: string;
  notes: readonly SungNote[];
  // The place of the last note that is or was heard; -1 before the first.
  heard: number;
  isSounding: boolean;
};

/** The live run since the last Play, for the window to draw. `changes` goes up with each change. */
export type SungRun = { threads: SungThread[]; isOver: boolean; changes: number };

type Keeper = { run: SungRun; listeners: Set<() => void> };

const keepers = new WeakMap<PluginApi, Keeper>();

function tell(keeper: Keeper): void {
  keeper.run.changes += 1;
  for (const listener of keeper.listeners) listener();
}

/** A new thread, from its `run.threadStarted` message, after the threads that started before it. */
export function startThread(before: readonly SungThread[], message: SentMessage): SungThread {
  const { stack, name } = isPlainObject(message.data) ? message.data : {};
  const stackId = typeof stack === 'string' ? stack : '';
  // Searched from the end, since a stack that broadcasts to itself can start thousands of threads.
  const latest = before.findLast((thread) => thread.stack === stackId);
  const turn = latest === undefined ? 0 : latest.turn + 1;
  return {
    key: `${stackId} ${String(turn)}`,
    stack: stackId,
    turn,
    name: typeof name === 'string' ? name : '',
    notes: [],
    heard: -1,
    isSounding: false,
  };
}

// Booked as a visual, so the light waits for the sound, however long the speakers take.
function bookLight(api: PluginApi, keeper: Keeper, thread: SungThread, note: SungNote): void {
  const place = thread.notes.length - 1;
  api.time.bookVisual(note.at, () => {
    thread.heard = place;
    thread.isSounding = true;
    tell(keeper);
  });
  api.time.bookVisual(note.at + note.seconds, () => {
    if (thread.heard !== place) return;
    thread.isSounding = false;
    tell(keeper);
  });
}

// The engine starts a run's first threads just before it sends `run.started`, so the first start after a run ends begins a new one.
function startRunIfOver(keeper: Keeper): boolean {
  if (!keeper.run.isOver) return false;
  keeper.run.threads = [];
  keeper.run.isOver = false;
  return true;
}

function endRun(keeper: Keeper): void {
  keeper.run.threads = [];
  keeper.run.isOver = true;
  tell(keeper);
}

/** Starts keeping what the live run sings, from the plugin's start, so a window opened mid-song knows its place. Call it once, in `start`. */
export function startSungRun(api: PluginApi): void {
  const keeper: Keeper = {
    run: { threads: [], isOver: true, changes: 0 },
    listeners: new Set(),
  };
  keepers.set(api, keeper);
  let readNote: (message: SentMessage) => SungNote | undefined = () => undefined;
  api.messages.on('run.threadStarted', (message) => {
    const score = api.services.get<ScoreService>('score');
    if (startRunIfOver(keeper)) readNote = score.readSungNotes(() => api.program.read());
    keeper.run.threads.push(startThread(keeper.run.threads, message));
    readNote(message);
    tell(keeper);
  });
  api.messages.on('music.meterChanged', (message) => void readNote(message));
  api.messages.on('music.notePlayed', (message) => {
    const note = readNote(message);
    const thread = note === undefined ? undefined : keeper.run.threads[note.thread - 1];
    if (note === undefined || thread === undefined) return;
    thread.notes = [...thread.notes, note];
    bookLight(api, keeper, thread, note);
  });
  for (const name of ['run.paused', 'run.resumed']) {
    api.messages.on(name, () => {
      tell(keeper);
    });
  }
  for (const name of ['run.finished', 'run.stopped', 'run.passEnded', 'program.opened']) {
    api.messages.on(name, () => {
      endRun(keeper);
    });
  }
}

function findKeeper(api: PluginApi): Keeper {
  const keeper = keepers.get(api);
  if (keeper === undefined) throw new Error('The sing-along plugin has not started');
  return keeper;
}

/** The live run now. It changes in place; `watchSungRun` says when. */
export function readSungRun(api: PluginApi): SungRun {
  return findKeeper(api).run;
}

/** Calls `listener` after each change of the live run. Gives back a function that stops it. */
export function watchSungRun(api: PluginApi, listener: () => void): () => void {
  const { listeners } = findKeeper(api);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
