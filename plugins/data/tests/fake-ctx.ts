import { makeCtxStandIns } from '@rbs/kernel';
import type { BlockCtx, MayPause, PlainObject, PluginMemory } from '@rbs/plugin-api';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import type { WebTrip } from '../services';

/** The run, as all threads see it: one shared memory per plugin, the printed lines, the saved files, the data files' text by asset id, and web pages' text by address. */
export type FakeRun = {
  shared: Map<PluginMemory, PlainObject>;
  printed: string[];
  saved: { fileName: string; text: string }[];
  files: Record<string, string>;
  pages: Record<string, string>;
};

export function makeFakeRun(files: Record<string, string> = {}): FakeRun {
  return { shared: new Map(), printed: [], saved: [], files, pages: {} };
}

// A fake page answers at once: a page with no text fails as an unread one does.
function readFakePage(run: FakeRun, address: string): WebTrip {
  const text = run.pages[address];
  return text === undefined ? { isDone: true, failCode: 'pageUnread' } : { isDone: true, text };
}

function notInThisFake(what: string): never {
  throw new Error(`The fake ctx has no ${what}`);
}

// The services data's blocks ask for: logic's print, and data's own file saving and loading.
function makeServices(run: FakeRun): Record<string, object> {
  return {
    logic: { print: (_ctx: BlockCtx, text: string) => run.printed.push(text) },
    data: {
      saveFile: (fileName: string, text: string) => run.saved.push({ fileName, text }),
      readFile: (file: { asset: string }) => run.files[file.asset],
      readWebPage: (address: string) => readFakePage(run, address),
      sendToWebPage: (address: string, text: string) => {
        run.pages[address] = text;
        return { isDone: true };
      },
    },
  };
}

// Turtle is an optional need and is off here, so its service is undefined, as in a real run.
function serviceIn(services: Record<string, object>, name: string): object | undefined {
  if (name === 'turtle') return undefined;
  return services[name] ?? notInThisFake(`service ${name}`);
}

// The fake keeps one shared memory per definition, made from that same definition, so the type matches.
function sharedMemoryIn(run: FakeRun, definition: PluginMemory): PlainObject {
  const made = run.shared.get(definition) ?? structuredClone(definition.shared ?? {});
  run.shared.set(definition, made);
  return made;
}

// The fake web pages answer at once, so a block waiting for one never pauses.
function* noPause(): MayPause<void> {}

/** A thread that runs the stack `stack` in this fake run. */
export function makeFakeCtx(run: FakeRun, stack = 's1'): BlockCtx {
  const services = makeServices(run);
  return {
    ...makeCtxStandIns(),
    sharedMemory: (definition) => sharedMemoryIn(run, definition) as never,
    service: (name) => serviceIn(services, name) as never,
    fail: (code: string) => {
      throw new FakeFailure(code);
    },
    waitUntilTrue(check) {
      if (!check()) throw new Error('The fake ctx never waits');
      return noPause();
    },
    thread: { id: 1, name: '', stack, home: stack },
    block: 'block1',
    now: () => 0,
  };
}
