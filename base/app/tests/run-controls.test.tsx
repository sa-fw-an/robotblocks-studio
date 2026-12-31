// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { defineBlock } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { makeAnnouncer, makeFindText } from '../src/index';
import { BASE_ENGLISH } from '../src/window/language-files';
import { RunControls } from '../src/window/RunControls';
import { usePlay } from '../src/window/use-play';
import { connectRun } from '../src/window/run-source';
import { makeFakeEngine, makeFakeMessages, makeStartProject } from './window-fakes';

afterEach(cleanup);

const START = defineBlock({ name: 'start', palette: 'waves', shape: 'start', trigger: 'play' });
const findText = makeFindText(BASE_ENGLISH, BASE_ENGLISH);

function showControls(project: Project = makeStartProject()) {
  const messages = makeFakeMessages();
  const { engine, calls, finish } = makeFakeEngine(messages);
  const run = connectRun({
    engine,
    messages,
    readProject: () => project,
    findBlock: (fullName) => (fullName === 'sea.start' ? START : undefined),
  });
  const announcer = makeAnnouncer();
  function Controls() {
    return (
      <RunControls
        run={run}
        engine={engine}
        project={{ read: () => project, subscribe: () => () => undefined }}
        addStartBlock={undefined}
        slowSeconds={0.5}
        play={usePlay({ run, announcer, findText })}
        findText={findText}
      />
    );
  }
  render(<Controls />);
  return { calls, announcer, run, engine, finish };
}

test('Play starts a run, and Pause keeps its place, greyed until then', async () => {
  const { calls } = showControls();
  const pause = screen.getByRole<HTMLButtonElement>('button', { name: 'Pause' });
  expect(pause.disabled).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));

  await waitFor(() => {
    expect(pause.disabled).toBe(false);
  });
  expect(calls).toContainEqual(['play', expect.any(Number)]);
});

test('Pause turns into Resume on the same button, so focus stays', async () => {
  showControls();
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  const pause = screen.getByRole<HTMLButtonElement>('button', { name: 'Pause' });
  await waitFor(() => {
    expect(pause.disabled).toBe(false);
  });
  pause.focus();

  fireEvent.click(pause);

  const resume = screen.getByRole('button', { name: 'Resume' });
  expect(resume).toBe(pause);
  expect(document.activeElement).toBe(resume);
});

test('Play turns into Stop on the same button while the program runs, and back once it ends', async () => {
  const { calls, finish } = showControls();
  const button = screen.getByRole('button', { name: 'Play' });

  await act(async () => {
    fireEvent.click(button);
    await Promise.resolve();
  });
  expect(screen.getByRole('button', { name: 'Stop' })).toBe(button);
  act(finish);
  expect(screen.getByRole('button', { name: 'Play' })).toBe(button);

  await act(async () => {
    fireEvent.click(button);
    await Promise.resolve();
  });
  fireEvent.click(button);
  expect(calls.at(-1)).toEqual(['stop']);
  expect(screen.getByRole('button', { name: 'Play' })).toBe(button);
});

test('holding Enter on Play presses it once', () => {
  showControls();
  const play = screen.getByRole('button', { name: 'Play' });

  expect(fireEvent.keyDown(play, { key: 'Enter' })).toBe(true);
  expect(fireEvent.keyDown(play, { key: 'Enter', repeat: true })).toBe(false);
});

test('a paused program shows Stop, with Resume beside it', async () => {
  showControls();
  fireEvent.click(screen.getByRole('button', { name: 'Step' }));

  expect(await screen.findByRole('button', { name: 'Resume' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
});

test('Play is Stop at once, before a slow start is ready, and pressing it goes back to Play', () => {
  const { engine } = showControls();
  // A camera that waits for the person's answer.
  engine.play = () => new Promise(() => undefined);

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));

  expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
});

test('Play with no Start block shows a short hint instead of doing nothing', async () => {
  const { announcer } = showControls({ ...makeStartProject(), stacks: [] });

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));

  expect(await screen.findByText('Play needs a Start block.')).toBeTruthy();
  await waitFor(() => {
    expect(announcer.read().polite).toBe('Play needs a Start block.');
  });
});

test('the Slow switch hands the Engine the slow speed, and pressing it again takes it away', () => {
  const { calls } = showControls();
  const slow = screen.getByRole('button', { name: 'Slow' });

  fireEvent.click(slow);
  fireEvent.click(slow);

  expect(calls).toEqual([
    ['setSlow', undefined],
    ['setSlow', 0.5],
    ['setSlow', undefined],
  ]);
});

// The tip starts with the button's name, so someone using voice control can say what they see (WCAG 2.5.3).
test('the Slow switch says whether it is on, and its tip starts with its name and gives the speed now', () => {
  showControls();
  const slow = screen.getByRole('button', { name: 'Slow' });

  expect([slow.getAttribute('aria-pressed'), slow.dataset.tip]).toEqual([
    'false',
    'Slow (now Normal)',
  ]);
  fireEvent.click(slow);
  expect([slow.getAttribute('aria-pressed'), slow.dataset.tip]).toEqual([
    'true',
    'Slow (now Slow)',
  ]);
});

test('Play draws its word beside its icon, and keeps it as its name and tip for when the word has no room', () => {
  showControls();
  const play = screen.getByRole('button', { name: 'Play' });
  const shown = play.querySelector('.rbs-button-words > :not([hidden])');

  expect([play.getAttribute('aria-label'), play.dataset.tip, shown?.textContent]).toEqual([
    'Play',
    'Play',
    'Play',
  ]);
});

test('Step and Slow are set apart from Play and Pause, as the quieter buttons', () => {
  showControls();
  const isQuiet = (name: string) =>
    screen.getByRole('button', { name }).closest('.rbs-run-quiet') !== null;

  expect(['Play', 'Pause', 'Step', 'Slow'].filter(isQuiet)).toEqual(['Step', 'Slow']);
});

test('Step while stopped starts a run and leaves it paused', async () => {
  const { calls } = showControls();

  fireEvent.click(screen.getByRole('button', { name: 'Step' }));

  expect(await screen.findByRole('button', { name: 'Resume' })).toBeTruthy();
  expect(calls).toContainEqual(['step', expect.any(Number)]);
});

test('the run controls say that a part loops, until Stop', async () => {
  const { run } = showControls();

  await act(async () => {
    await run.playFrom('b1', true);
  });
  expect(screen.getByText('Looping')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  expect(screen.queryByText('Looping')).toBeNull();
});
