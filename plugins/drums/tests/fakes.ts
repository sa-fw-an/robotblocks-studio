import type {
  AnySlotValues,
  BlockCtx,
  BlockDefinition,
  PlainObject,
  RunResult,
  Signal,
} from '@rbs/plugin-api';
import type { MusicService } from '../../music/services';
import type { HitBooking, InstrumentSource, SoundService } from '../../sound/services';

/** What `ctx.fail` throws in a test, so the test can check the code and its words. */
export class FakeFailure extends Error {
  constructor(
    readonly code: string,
    readonly params: PlainObject | undefined,
  ) {
    super(`ctx.fail('${code}')`);
  }
}

/** A thread for block tests: a fake `music` service, and one list of everything that happened, in order. */
export type FakeThread = { ctx: BlockCtx; happened: string[] };

function makeFakeMusic(happened: string[]): MusicService {
  let drumForPitches: string | undefined;
  return {
    *playDrum(_ctx, drum) {
      happened.push(`play ${drum}`);
      yield { kind: 'until', time: 0 };
    },
    setDrumForPitches(_ctx, drum) {
      happened.push(`pitches play ${drum ?? 'pitches'}`);
      const replacedDrum = drumForPitches;
      drumForPitches = drum;
      return replacedDrum;
    },
    *mapPitchesToDrum(ctx, drum) {
      happened.push(`map pitches to ${drum}`);
      return yield* ctx.runMouth('do');
    },
    setDrumVolume(_ctx, drum, volume) {
      happened.push(`volume of ${drum} is ${String(volume)}`);
    },
    readPlayed: () => notInThisFake(),
    isSilent: () => notInThisFake(),
  };
}

function notInThisFake(): never {
  throw new Error('The drums blocks should not need this part of ctx');
}

function makeFakeRunMouth(happened: string[], mouthSignal?: Signal): BlockCtx['runMouth'] {
  return function* (mouth) {
    happened.push(`mouth ${mouth}`);
    yield { kind: 'until', time: 0 };
    return mouthSignal;
  };
}

/** Makes a thread whose mouths give back `mouthSignal` when they run. */
export function makeFakeThread(mouthSignal?: Signal): FakeThread {
  const happened: string[] = [];
  const music = makeFakeMusic(happened);
  const ctx: BlockCtx = {
    // The fake hands out its one service whatever type the block asks for.
    service: () => music as never,
    runMouth: makeFakeRunMouth(happened, mouthSignal),
    fail(code, params) {
      throw new FakeFailure(code, params);
    },
    value: notInThisFake,
    wait: notInThisFake,
    waitUntil: notInThisFake,
    waitUntilTrue: notInThisFake,
    waitForThreads: notInThisFake,
    now: notInThisFake,
    random: notInThisFake,
    thread: { id: 1, name: 'Stack 1', stack: 'b1', home: 'b1' },
    block: 'block1',
    memory: notInThisFake,
    sharedMemory: notInThisFake,
    memoryOf: notInThisFake,
    listThreads: notInThisFake,
    setting: notInThisFake,
    send: notInThisFake,
    sendFrom: notInThisFake,
    trigger: notInThisFake,
    findStacks: notInThisFake,
    runStack: notInThisFake,
    isLastBlockOf: notInThisFake,
    stackDepth: 0,
    startThread: notInThisFake,
    stopThread: notInThisFake,
    program: { read: notInThisFake, apply: notInThisFake, findSlotValues: notInThisFake },
    pause: notInThisFake,
  };
  return { ctx, happened };
}

function isGenerator(result: RunResult<unknown>): result is Generator<unknown, unknown> {
  return typeof result === 'object' && result !== null && 'next' in result;
}

/** Runs one block to its end in the fake thread, as the engine would, and gives back its signal. */
export function runBlock(block: BlockDefinition, thread: FakeThread, slots: AnySlotValues) {
  if (block.shape === 'start' || block.run === undefined) throw new Error('no run');
  const result = block.run(thread.ctx, slots);
  if (!isGenerator(result)) return result;
  for (;;) {
    const step = result.next();
    if (step.done === true) return step.value;
  }
}

/** Everything a fake `sound` service was asked, so tests can check it. */
export type SoundRecord = {
  registered: { name: string; source: InstrumentSource }[];
  loads: string[][];
  hits: HitBooking[];
  previewHits: Omit<HitBooking, 'at'>[];
};

/** A fake `sound` service that records what it was asked. Loading always works. */
export function makeFakeSound(): { sound: SoundService; record: SoundRecord } {
  const record: SoundRecord = { registered: [], loads: [], hits: [], previewHits: [] };
  const sound: SoundService = {
    registerInstrument(name, source) {
      record.registered.push({ name, source });
    },
    listInstruments: () => record.registered.map((instrument) => instrument.name),
    listTunedInstruments: () => [],
    load(instruments) {
      record.loads.push([...instruments]);
      return Promise.resolve({ failed: [] });
    },
    hit(hit) {
      record.hits.push(hit);
    },
    hitNow(hit) {
      record.previewHits.push(hit);
    },
    play: notInThisFake,
    playNow: notInThisFake,
    setMasterVolume: notInThisFake,
    silence: notInThisFake,
    stopInstrument: notInThisFake,
    holdNow: notInThisFake,
    releaseNow: notInThisFake,
    playPreview: notInThisFake,
  };
  return { sound, record };
}
