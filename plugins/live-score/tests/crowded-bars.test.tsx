// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { notePlayed } from './note-played';
import { EVEN_TIMELINE, timeX } from '../timeline';
import { DEFAULT_SCALE } from '../zoom';
import { showLiveScore } from './show-live-score';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const SECONDS = 0.05;

// A bar of sixteenths at a very fast tempo, then the first note of bar 2, with a low note in another part.
const FAST_BARS = [
  ...Array.from({ length: 17 }, (_note, index) =>
    notePlayed({
      pitches: ['C 5'],
      start: index * SECONDS,
      length: SECONDS,
      noteValue: '1/16',
      wholeNotesPlayed: `${String(index)}/16`,
      pitchBlocks: [`p${String(index)}`],
    }),
  ),
  notePlayed({
    thread: 2,
    pitches: ['C 3'],
    start: 16 * SECONDS,
    wholeNotesPlayed: '1',
    pitchBlocks: ['low'],
  }),
];

function noteX(block: string): number {
  return Number(document.querySelector(`[data-block="${block}"]`)?.getAttribute('data-x'));
}

test('in the piano roll, a bar line stands right where its bar starts', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(...FAST_BARS);

  fireEvent.click(screen.getByRole('button', { name: 'Piano roll' }));

  const barLine = document.querySelector('.live-score-bar line');
  expect(Number(barLine?.getAttribute('x1'))).toBe(noteX('p16'));
});

test('a stopped playhead stays at its moment when the view changes', async () => {
  let status: 'running' | 'stopped' = 'running';
  const liveScore = await showLiveScore((base) => {
    base.engine = { ...base.engine, status: () => status };
    base.time = { ...base.time, runTimeNow: () => 16 * SECONDS };
  });
  await liveScore.send(...FAST_BARS);
  const playhead = () => document.querySelector<HTMLElement>('.live-score-playhead');
  expect(playhead()?.style.transform).toBe(`translateX(${String(noteX('p16'))}px)`);
  status = 'stopped';

  fireEvent.click(screen.getByRole('button', { name: 'Piano roll' }));

  const evenX = timeX(EVEN_TIMELINE, 16 * SECONDS);
  expect(playhead()?.style.transform).toBe(`translateX(${String(evenX)}px)`);
});

test('a change of view keeps the same moment at the left edge, and goes on following', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(...FAST_BARS);
  const scroller = document.querySelector('.live-score-scroll') ?? document.body;
  const follow = screen.getByRole('button', { name: 'Follow' });
  scroller.scrollLeft = noteX('p16') * DEFAULT_SCALE;
  fireEvent.scroll(scroller);
  fireEvent.click(follow);

  fireEvent.click(screen.getByRole('button', { name: 'Piano roll' }));
  fireEvent.scroll(scroller);

  expect(scroller.scrollLeft).toBeCloseTo(noteX('p16') * DEFAULT_SCALE);
  expect(follow.getAttribute('aria-pressed')).toBe('true');
});

test('the path strip starts each square just after its bar line, in both views', async () => {
  const liveScore = await showLiveScore();
  const move = {
    thread: 1,
    block: 'm1',
    kind: 'forward',
    amount: 100,
    from: { x: 0, y: 0, heading: 0 },
    to: { x: 0, y: 100, heading: 0 },
    isPenDown: true,
  };
  await liveScore.send(...FAST_BARS, {
    name: 'turtle.moved',
    data: move,
    runTime: 16 * SECONDS,
  });

  for (const view of ['Staff', 'Piano roll']) {
    fireEvent.click(screen.getByRole('button', { name: view }));

    const barLine = Number(document.querySelector('.live-score-bar line')?.getAttribute('x1'));
    const square = document.querySelector<HTMLElement>('[data-path-bar="2"]');
    expect(parseFloat(square?.style.left ?? '')).toBeCloseTo(barLine + 4);
  }
});

for (const view of ['Separate parts', 'Condensed']) {
  test(`in ${view}, a bar line after very fast notes stands between them and the next bar`, async () => {
    const liveScore = await showLiveScore();
    await liveScore.send(...FAST_BARS);

    fireEvent.click(screen.getByRole('button', { name: view }));

    const barLine = Number(document.querySelector('.live-score-bar line')?.getAttribute('x1'));
    expect(barLine).toBeGreaterThan(noteX('p15') + 5);
    expect(barLine).toBeLessThan(noteX('p16') - 5);
    expect(noteX('low')).toBe(noteX('p16'));
  });
}
