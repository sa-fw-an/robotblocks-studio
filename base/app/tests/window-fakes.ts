import type { PlainObject, PlainValue, Project, RunState, SentMessage } from '@rbs/plugin-api';
import { makeEmptyProject } from '@rbs/program';
import { vi } from 'vitest';
import type { AppStorage, SaveState } from '../src/index';
import type { DrawingEngine } from '../src/window/due-visuals';
import type { RunEngine } from '../src/window/run-source';

/** Pretends the screen is a phone: a narrow screen matches every `max-width` media query. Undo with `vi.unstubAllGlobals`. */
export function fakePhoneScreen(): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width'),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

/** The base's messages without the Kernel: `on` to listen, `send` to deliver at once. */
export function makeFakeMessages() {
  const listeners = new Map<string, ((message: SentMessage) => void)[]>();
  return {
    on(name: string, hear: (message: SentMessage) => void) {
      listeners.set(name, [...(listeners.get(name) ?? []), hear]);
    },
    send(name: string) {
      for (const hear of listeners.get(name) ?? []) hear({ name, data: null });
    },
  };
}

type FakeMessages = ReturnType<typeof makeFakeMessages>;

// A Play of a tool's own program records the program's title, and the blocks it pauses at.
function playCall(seed: number, options?: Parameters<RunEngine['play']>[1]): (string | number)[] {
  if (options?.program === undefined) return ['play', seed];
  return ['play', options.program.read().title, (options.pauseAt ?? []).join(' ')];
}

/** An Engine that only records calls, counts the times it was asked to show drawings, and sends the run messages a real one would. */
export function makeFakeEngine(messages: FakeMessages) {
  let status: RunState = 'stopped';
  const calls: (string | number | undefined)[][] = [];
  const drawings = { shown: 0 };
  function become(call: (string | number)[], next: RunState, message: string): Promise<void> {
    calls.push(call);
    status = next;
    messages.send(message);
    return Promise.resolve();
  }
  const engine: RunEngine & DrawingEngine = {
    status: () => status,
    play: (seed, options) => become(playCall(seed, options), 'running', 'run.started'),
    step: (seed) => become(['step', seed], 'paused', 'run.paused'),
    clickStack: (top, seed) => become(['clickStack', top, seed], 'running', 'run.started'),
    stop: () => {
      void become(['stop'], 'stopped', 'run.stopped');
    },
    pause: () => {
      void become(['pause'], 'paused', 'run.paused');
    },
    resume: () => {
      void become(['resume'], 'running', 'run.resumed');
    },
    setSlow: (seconds) => {
      calls.push(['setSlow', seconds]);
    },
    showDueDrawings: () => {
      drawings.shown += 1;
    },
  };
  // A run that ends by itself: the Engine stops and sends `run.finished`.
  function finish(): void {
    status = 'stopped';
    messages.send('run.finished');
  }
  return { engine, calls, finish, drawings };
}

/** A project with one stack whose top block is `sea.start`, and any project settings. */
export function makeStartProject(settings: Record<string, PlainObject> = {}): Project {
  const empty = makeEmptyProject({ id: 'p1', title: 'Waves', now: '', appVersion: '0.1.0' });
  return {
    ...empty,
    settings,
    stacks: [{ top: 'b1', x: 0, y: 0 }],
    blocks: { b1: { name: 'sea.start' } },
  };
}

/** Browser storage kept in memory, with a way to send save states. */
export function makeFakeStorage(stored: Record<string, PlainValue> = {}) {
  const written: [string, PlainValue][] = [];
  const saveListeners = new Set<(state: SaveState) => void>();
  const storage: AppStorage = {
    readUserSettings: () => Promise.resolve(stored),
    writeUserSetting: (name, value) => {
      written.push([name, value]);
      return Promise.resolve();
    },
    readViewState: () => Promise.resolve(undefined),
    writeViewState: () => Promise.resolve(),
    onSaveState(listener) {
      saveListeners.add(listener);
      return () => saveListeners.delete(listener);
    },
  };
  function sendSaveState(state: SaveState): void {
    for (const listener of saveListeners) listener(state);
  }
  return { storage, written, sendSaveState };
}
