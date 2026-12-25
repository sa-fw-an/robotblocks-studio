// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import { afterEach, expect, test, vi } from 'vitest';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import type { MixedStack } from '../../music/services';
import contents from '../main';
import { MixerView } from '../mixer-view';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };

const findEnglish = makeFindWords({ mixer: english });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function mixed(place: number, changes: Partial<MixedStack> = {}): MixedStack {
  return {
    stack: `s${String(place + 1)}`,
    place,
    name: '',
    volume: 100,
    isMuted: false,
    isSoloed: false,
    isSilent: false,
    ...changes,
  };
}

// Shows the Mixer with a stand-in for music's service, which writes down what it is asked.
async function showMixer(stacks: MixedStack[]) {
  const asked: unknown[][] = [];
  const note =
    (name: string) =>
    (...values: unknown[]) =>
      asked.push([name, ...values]);
  const run = { status: 'stopped' as 'running' | 'stopped', reads: 0, sample: 1 };
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.engine = { ...base.engine, status: () => run.status };
  const mixer = {
    listStacks: () => stacks,
    songVolume: () => 80,
    stackOf: () => 's1',
    dragVolume: note('drag'),
    saveVolume: note('save'),
    cancelDrag: note('cancel'),
    toggleMute: note('mute'),
    toggleSolo: note('solo'),
  };
  const readWaves = () => {
    run.reads += 1;
    return [{ thread: 1, wave: Float32Array.from([run.sample]) }];
  };
  const kernel = await startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makePlugin('tools'),
      makeServicePlugin('sound', { 'sound.scope': { readWaves } }),
      makeServicePlugin('music', { 'music.mixer': mixer }),
    ],
    [info.name],
    base,
  );
  const shown = render(
    <MixerView api={kernel.apiFor('mixer')} toolWindow={makeToolWindowStandIn()} />,
  );
  return { asked, run, kernel, shown };
}

const slider = (name: string) => screen.getByRole('slider', { name });

test('each stack has its name, and two with one name say whose turtle they are', async () => {
  await showMixer([mixed(0, { name: 'Bass' }), mixed(1), mixed(2, { name: 'Bass' })]);

  const rows = screen.getAllByRole('listitem').map((row) => row.getAttribute('aria-label'));

  expect(rows).toEqual(['Bass (turtle 1)', 'turtle 2', 'Bass (turtle 3)']);
});

test('a name with a dollar sign is shown as it is written', async () => {
  await showMixer([mixed(0, { name: "$& $'" })]);

  expect(slider("Volume of $& $'")).toBeDefined();
});

test('dragging a slider is heard at each move and saved once, when it is let go', async () => {
  const { asked } = await showMixer([mixed(0)]);

  for (const value of [80, 60, 40]) {
    fireEvent.change(slider('Volume of turtle 1'), { target: { value } });
  }
  expect(asked.map(([name]) => name)).toEqual(['drag', 'drag', 'drag']);
  fireEvent.pointerUp(slider('Volume of turtle 1'));
  fireEvent.blur(slider('Volume of turtle 1'));

  expect(asked.slice(3)).toEqual([['save', 's1', 40]]);
});

test('a slider put back where it was saves nothing', async () => {
  const { asked } = await showMixer([mixed(0)]);

  fireEvent.change(slider('Volume of turtle 1'), { target: { value: 60 } });
  fireEvent.change(slider('Volume of turtle 1'), { target: { value: 100 } });
  fireEvent.pointerUp(slider('Volume of turtle 1'));

  expect(asked.at(-1)).toEqual(['cancel']);
  expect(asked.some(([name]) => name === 'save')).toBe(false);
});

test('closing the window in the middle of a drag gives the drag up', async () => {
  const { asked, shown } = await showMixer([mixed(0)]);
  fireEvent.change(slider('Volume of Whole song'), { target: { value: 10 } });

  shown.unmount();

  expect(asked[0]).toEqual(['drag', null, 10]);
  expect(asked.at(-1)).toEqual(['cancel']);
});

test('Mute and Solo show what is on and ask music to change it', async () => {
  const { asked } = await showMixer([mixed(0, { isMuted: true, isSilent: true })]);
  const mute = screen.getByRole('button', { name: 'Mute turtle 1' });

  expect(mute.getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(mute);
  fireEvent.click(screen.getByRole('button', { name: 'Solo turtle 1' }));

  expect(asked).toEqual([
    ['mute', 's1'],
    ['solo', 's1'],
  ]);
});

test('with no stack that sounds it says what to do, and Play waits', async () => {
  await showMixer([]);

  expect(screen.getByText(english.noStacks)).toBeDefined();
  expect(screen.getByRole('button', { name: 'Play' }).hasAttribute('disabled')).toBe(true);
});

test('the status line counts the stacks heard', async () => {
  await showMixer([mixed(0, { isSoloed: true }), mixed(1, { isSilent: true })]);

  expect(screen.getByText('Solo is on: you hear 1 of 2 stacks.')).toBeDefined();
});

test('the level follows the sound while it plays, and nothing is read once it is quiet', async () => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  const { run, kernel, shown } = await showMixer([mixed(0)]);
  const level = () =>
    Number(
      shown.container
        .querySelector<HTMLElement>('[data-level-of]')
        ?.style.getPropertyValue('--mixer-level'),
    );
  run.status = 'running';
  await act(async () => {
    kernel.messages.send('run', { name: 'run.started', data: {} });
    await Promise.resolve();
  });
  vi.advanceTimersByTime(100);
  expect(level()).toBe(1);

  run.status = 'stopped';
  run.sample = 0;
  vi.advanceTimersByTime(3000);
  expect(level()).toBe(0);
  const readsWhenQuiet = run.reads;
  vi.advanceTimersByTime(3000);
  expect(run.reads).toBe(readsWhenQuiet);
});
