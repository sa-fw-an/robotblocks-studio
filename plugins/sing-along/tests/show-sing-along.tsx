import { act, render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import type { BaseParts } from '@rbs/kernel';
import type { HeadlessRender, RunState, SentMessage } from '@rbs/plugin-api';
import { vi } from 'vitest';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import type { SungNote } from '../../score/services';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { SingAlongView } from '../tools/sing-along-view';

const THREAD_STARTED: SentMessage = {
  name: 'run.threadStarted',
  data: { thread: 1, stack: 's1', name: 'Choir' },
};
const NOTE_PLAYED: SentMessage = { name: 'music.notePlayed', data: {} };

// The score service of a project with this song: the first note message is its first note, and so on.
function scoreStandIn(song: readonly SungNote[]) {
  return {
    hasLyrics: () => song.some((note) => note.lyrics.length > 0),
    readSungNotes: () => {
      let place = -1;
      return (message: SentMessage) => {
        if (message.name !== NOTE_PLAYED.name) return undefined;
        place += 1;
        return song[place];
      };
    },
  };
}

// The engine and the screen of a run: `status` says how the run is, and `lights` holds what waits to be shown.
function makeRun(): { status: RunState; lights: (() => void)[] } {
  return { status: 'stopped', lights: [] };
}

function renderOf(song: readonly SungNote[]): HeadlessRender {
  return {
    bookings: [],
    messages: [THREAD_STARTED, ...song.map(() => NOTE_PLAYED)],
    endReason: 'finished',
    endTime: song.length,
  };
}

function startPlugin(song: readonly SungNote[], base: BaseParts) {
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makePlugin('tools'),
      makePlugin('music'),
      makePlugin('logic'),
      makeServicePlugin('score', { score: scoreStandIn(song) }),
    ],
    [info.name],
    base,
  );
}

/** Shows the tool for a project with this song, and gives ways to run it. */
export async function showSingAlong(song: readonly SungNote[]) {
  vi.useFakeTimers();
  const run = makeRun();
  const play = vi.fn(() => Promise.resolve(true));
  const stop = vi.fn();
  const base = makeBaseStandIns();
  base.findText = makeFindWords({ 'sing-along': english });
  const project = { ...EMPTY_PROJECT };
  base.program = { ...base.program, read: () => project };
  base.tools = { ...base.tools, play, stop };
  const renderHeadless = () => Promise.resolve(renderOf(song));
  base.engine = { ...base.engine, status: () => run.status, renderHeadless };
  const bookVisual = (_runTime: number, show: () => void) => run.lights.push(show);
  base.time = { ...base.time, now: () => 0, toClockTime: (runTime) => runTime, bookVisual };
  const kernel = await startPlugin(song, base);
  const api = kernel.apiFor('sing-along');
  await act(async () => {
    render(<SingAlongView api={api} toolWindow={makeToolWindowStandIn()} />);
    await vi.advanceTimersByTimeAsync(10);
  });
  return {
    play,
    stop,
    ...runControls(run, (message) => {
      kernel.messages.sendFromRun(message);
    }),
  };
}

function runControls(run: ReturnType<typeof makeRun>, sendFromRun: (message: SentMessage) => void) {
  const send = (message: SentMessage) =>
    act(async () => {
      sendFromRun(message);
      await vi.advanceTimersByTimeAsync(20);
    });
  return {
    startRun: () => {
      run.status = 'running';
      return send(THREAD_STARTED);
    },
    pauseRun: () => {
      run.status = 'paused';
      return send({ name: 'run.paused', data: {} });
    },
    // Plays the next note, and lets it be heard.
    hearNote: async () => {
      await send(NOTE_PLAYED);
      const [light] = run.lights.splice(0);
      act(() => light?.());
    },
    endRun: () => {
      run.status = 'stopped';
      return send({ name: 'run.finished', data: {} });
    },
  };
}
