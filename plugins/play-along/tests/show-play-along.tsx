import { act, render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import type { HeadlessRender, PlainValue, RunState, SentMessage } from '@rbs/plugin-api';
import { vi } from 'vitest';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { PlayAlongView } from '../tools/play-along-view';
import { barsOf } from './make-song';

const MUSIC = { tempo: 120, meter: { beatsPerBar: 4, beatValue: { top: 1, bottom: 4 } }, a4: 440 };

const musicServices = {
  'music.settings': { startingMusic: () => MUSIC },
  'music.bars': {
    readBars: (_messages: unknown, song: { endAt: number }) => barsOf(Math.ceil(song.endAt / 2)),
  },
  'music.key': {
    pitchWordsInProjectKey: (key: number) => `key ${String(key)}`,
    listenToKeyChanges: () => () => undefined,
    spellingNow: () => 'C major',
  },
};

/** What a test can see and change: the settings kept, the keys that sounded, how often the program was stopped, and the program's messages. */
export type Shown = Awaited<ReturnType<typeof showPlayAlong>>;

type Given = { saved?: PlainValue; endReason?: HeadlessRender['endReason']; status?: RunState };

// The base with a silent run that sends these messages.
function makeTestBase(messages: SentMessage[], { endReason = 'finished', status }: Given) {
  const base = makeBaseStandIns();
  // The tool reads only these parts of a render.
  const rendered = { messages, bookings: [], endReason } as unknown as HeadlessRender;
  const renderHeadless = vi.fn(() => Promise.resolve(rendered));
  const stopProgram = vi.fn();
  base.findText = makeFindWords({ [info.name]: english });
  base.program = { ...base.program, read: () => EMPTY_PROJECT };
  base.engine = { ...base.engine, renderHeadless, status: () => status ?? 'stopped' };
  base.tools = { ...base.tools, stop: stopProgram };
  return { base, renderHeadless, stopProgram };
}

// Sound that plays nothing, on a clock the test moves. It keeps the channel of each key held.
function makeSoundPlugin() {
  const held: string[] = [];
  const clock = { now: 0 };
  const sound = {
    load: () => Promise.resolve({ failed: [] }),
    holdNow: ({ channel }: { channel: string }) => held.push(channel),
    releaseNow: () => undefined,
  };
  const soundClock = {
    ...{ turnOn: () => Promise.resolve(true), now: () => clock.now, outputDelay: () => 0 },
    ...{ book: () => undefined, cancelBooked: () => undefined },
  };
  return { held, clock, plugin: makeServicePlugin('sound', { sound, 'sound.clock': soundClock }) };
}

/** Shows the tool on a project whose silent run sends these messages. Sounds are kept, not played. Needs fake timers. */
export async function showPlayAlong(messages: SentMessage[], given: Given = {}) {
  const { base, renderHeadless, stopProgram } = makeTestBase(messages, given);
  const { held, clock, plugin } = makeSoundPlugin();
  const kernel = await startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makePlugin('tools', { contents: { palettes: [{ name: 'tools', color: 'tools' }] } }),
      makeServicePlugin('music', musicServices),
      plugin,
    ],
    [info.name],
    base,
  );
  const kept: PlainValue[] = [];
  const toolWindow = {
    ...makeToolWindowStandIn(),
    saved: given.saved,
    save: (value: PlainValue) => kept.push(value),
  };
  render(<PlayAlongView api={kernel.apiFor(info.name)} toolWindow={toolWindow} />);
  await act(() => vi.advanceTimersByTimeAsync(10));
  return { kept, held, clock, renderHeadless, stopProgram, kernel };
}
