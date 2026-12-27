import type {
  BlockId,
  PlainObject,
  PlainValue,
  Project,
  RunState,
  SentMessage,
} from '@rbs/plugin-api';
import { makeEmptyProject, writeSaveFile } from '@rbs/program';
import { onTestFinished, vi } from 'vitest';
import type { AppStorage, SaveState } from '../src/index';
import type { RunEngine } from '../src/window/run-source';

/** Pretends the screen is a phone: a narrow screen matches every `max-width` media query. Undo with `vi.unstubAllGlobals`. */
export function fakePhoneScreen(): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width'),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

/** A text field beside the window, so keys pressed in it are typing. It goes away after the test. */
export function addTextField(): HTMLInputElement {
  const field = document.createElement('input');
  document.body.append(field);
  onTestFinished(() => {
    field.remove();
  });
  return field;
}

/** Pretends the browser matches only the media queries listed. Undo with `vi.unstubAllGlobals`. */
export function matchOnly(matchingQueries: string[]): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: matchingQueries.includes(query),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

/** Catches downloads, which go through a link the browser clicks, and keeps their file names. Undo with `vi.restoreAllMocks`. */
export function catchDownloads(): string[] {
  const names: string[] = [];
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  return names;
}

/** The bytes of a `.rbs` file holding an empty project with this title. */
export function makeSaveFile(title: string): Uint8Array<ArrayBuffer> {
  const project = makeEmptyProject({ id: 'p_rain', title, now: '', appVersion: '0.1.0' });
  const bytes = writeSaveFile({ projectText: JSON.stringify(project), assetFiles: new Map() });
  return new Uint8Array(bytes);
}

/** The base's messages without the Kernel: `on` to listen, `send` to deliver at once. */
export function makeFakeMessages() {
  const listeners = new Map<string, ((message: SentMessage) => void)[]>();
  return {
    on(name: string, hear: (message: SentMessage) => void) {
      listeners.set(name, [...(listeners.get(name) ?? []), hear]);
    },
    send(name: string, data: PlainValue = null) {
      for (const hear of listeners.get(name) ?? []) hear({ name, data });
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
  let loopedBlock: BlockId | undefined;
  function become(call: (string | number)[], next: RunState, message: string): Promise<void> {
    calls.push(call);
    status = next;
    messages.send(message);
    return Promise.resolve();
  }
  const engine: RunEngine = {
    status: () => status,
    play: (seed, options) => become(playCall(seed, options), 'running', 'run.started'),
    // Blocks named `loose` are never reached, and those named `quick` take no time.
    playFrom: async ({ block, seed, isLooping }) => {
      if (block === 'loose') return 'notReached';
      if (block === 'quick' && isLooping) return 'takesNoTime';
      loopedBlock = isLooping ? block : undefined;
      await become(['playFrom', block, seed], 'running', 'run.started');
      return 'playing';
    },
    loopedBlock: () => loopedBlock,
    step: (seed) => become(['step', seed], 'paused', 'run.paused'),
    clickStack: (top, seed) => become(['clickStack', top, seed], 'running', 'run.started'),
    stop: () => {
      loopedBlock = undefined;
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
  };
  // A run that ends by itself: the Engine stops and sends `run.finished`.
  function finish(): void {
    status = 'stopped';
    messages.send('run.finished');
  }
  // A block of the run fails, as an empty slot does.
  function fail(block: string): void {
    messages.send('run.blockFailed', { block });
  }
  return { engine, calls, finish, fail };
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
