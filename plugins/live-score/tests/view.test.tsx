// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { PlainObject, SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { showLiveScore } from './show-live-score';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function notePlayed(changes: PlainObject = {}): SentMessage {
  const data = {
    thread: 1,
    pitches: ['sol 4'],
    drums: [],
    instrument: 'electronic synth',
    start: 0,
    length: 0.5,
    wholeNotesPlayed: '0',
    noteValue: '1/4',
    block: 'n1',
    pitchBlocks: ['p1'],
    drumBlocks: [],
  };
  return { name: 'music.notePlayed', data: { ...data, ...changes }, runTime: 0 };
}

const RUN_STARTED: SentMessage = { name: 'run.started', data: {}, runTime: 0 };

test('before Play, the window says how to see the score', async () => {
  await showLiveScore();

  expect(screen.getByText('Press Play to see the score here.')).toBeTruthy();
});

test('a thread shows under its Start block name once it plays a note', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(
    RUN_STARTED,
    { name: 'run.threadStarted', data: { stack: 's1', name: 'melody' }, runTime: 0 },
    notePlayed(),
  );

  expect(screen.getByText('melody')).toBeTruthy();
});

test('each pitch is a button carrying the block that gave it, with its accidental drawn', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(notePlayed({ pitches: ['C♯ 4', 'E 4'], pitchBlocks: ['p1', 'p2'] }));

  const sharp = document.querySelector('[data-block="p1"]');
  expect(sharp?.getAttribute('role')).toBe('button');
  expect(sharp?.textContent).toContain('♯');
  expect(document.querySelector('[data-block="p2"]')).not.toBeNull();
});

test('notes from below and above middle C share a grand staff with both clefs', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(notePlayed({ pitches: ['C 3'] }), notePlayed({ pitches: ['C 5'] }));

  expect(document.querySelectorAll('[data-staff="pitch"]')).toHaveLength(1);
  expect(document.querySelector('.live-score-clef')?.textContent).toBe('𝄞𝄢');
});

test('a bar line with its number goes before the note that starts bar 2; bar 1 has only its number', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(notePlayed(), notePlayed({ start: 2, wholeNotesPlayed: '1' }));

  expect(document.querySelector('[data-bar="2"] text')?.textContent).toBe('2');
  expect(document.querySelectorAll('.live-score-bar line')).toHaveLength(1);
});

test('drums get their own staff under the pitch staff, each drum a button carrying its block', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(notePlayed({ drums: ['drums.snare'], drumBlocks: ['d1'] }));

  const staves = [...document.querySelectorAll('[data-staff]')];
  expect(staves.map((staff) => staff.getAttribute('data-staff'))).toEqual(['pitch', 'drum']);
  expect(document.querySelector('[data-block="d1"]')?.getAttribute('role')).toBe('button');
});

test('turtle moves show on a turtle clef, each a button carrying its block, saying what it did', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(
    {
      name: 'turtle.moved',
      data: { thread: 1, block: 't1', kind: 'forward', amount: 100 },
      runTime: 0,
    },
    {
      name: 'turtle.moved',
      data: { thread: 1, block: 't2', kind: 'setHeading', heading: 90 },
      runTime: 1,
    },
  );

  expect(document.querySelector('[data-staff="turtle"]')).not.toBeNull();
  expect(document.querySelector('[data-block="t1"] title')?.textContent).toBe('forward 100');
  expect(document.querySelector('[data-block="t2"]')?.textContent).toContain('90');
});

test('the score is one Tab stop, and each note reads out what it is and where', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(notePlayed({ pitches: ['C 4'] }), notePlayed({ start: 0.5, block: 'n2' }));

  const stops = document.querySelectorAll('.live-score-note[tabindex="0"]');
  expect(stops).toHaveLength(1);
  expect(stops[0]?.getAttribute('aria-label')).toBe('Play bar 1');
  const note = document.querySelector('[data-block="p1"]');
  expect(note?.getAttribute('aria-label')).toBe('C 4, quarter note, bar 1, turtle 1');
});

test('Right moves to the next note in time, and Down to the staff below', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(
    notePlayed({ pitchBlocks: ['p1'] }),
    notePlayed({ start: 0.5, pitchBlocks: ['p2'], drums: ['drums.snare'], drumBlocks: ['d2'] }),
  );
  const first = document.querySelector<SVGElement>('[data-block="p1"]');
  first?.focus();

  fireEvent.keyDown(first ?? document.body, { key: 'ArrowRight' });
  expect(document.activeElement?.getAttribute('data-block')).toBe('p2');

  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'ArrowDown' });
  expect(document.activeElement?.getAttribute('data-block')).toBe('d2');
  expect(document.activeElement?.getAttribute('tabindex')).toBe('0');
});

test('the playhead shows the run time sounding now, from the audio clock', async () => {
  const liveScore = await showLiveScore((base) => {
    base.engine = { ...base.engine, status: () => 'running' };
    base.time = { ...base.time, now: () => 3, toClockTime: (runTime) => runTime + 1.5 };
  });

  await liveScore.send(notePlayed());

  const playhead = document.querySelector<HTMLElement>('.live-score-playhead');
  expect(playhead?.style.transform).toBe('translateX(174px)');
});

test('the piano roll switch turns the staff into a roll, and an off-key pitch says its cents', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(notePlayed({ pitches: ['A 4 +20¢'] }));

  fireEvent.click(screen.getByRole('button', { name: 'Piano roll' }));

  expect(document.querySelector('[data-staff="roll"]')).not.toBeNull();
  expect(document.querySelector('[data-block="p1"] title')?.textContent).toBe(
    'A 4 +20¢, +20 cents from A4',
  );
});

test('the Staff and Piano roll switch shows which view is on, and Staff brings the staff back', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(notePlayed());
  const staff = screen.getByRole('button', { name: 'Staff' });
  const roll = screen.getByRole('button', { name: 'Piano roll' });
  expect([staff, roll].map((button) => button.getAttribute('aria-pressed'))).toEqual([
    'true',
    'false',
  ]);

  fireEvent.click(roll);
  fireEvent.click(staff);

  expect(staff.getAttribute('aria-pressed')).toBe('true');
  expect(document.querySelector('[data-staff="pitch"]')).not.toBeNull();
});

test('in the piano roll, the key sounding now is highlighted', async () => {
  const liveScore = await showLiveScore((base) => {
    base.engine = { ...base.engine, status: () => 'running' };
    base.time = { ...base.time, now: () => 0.25, toClockTime: (runTime) => runTime };
  });
  await liveScore.send(notePlayed({ pitches: ['C 4'] }));

  fireEvent.click(screen.getByRole('button', { name: 'Piano roll' }));
  await liveScore.send();

  const sounding = document.querySelectorAll('.live-score-key.is-sounding');
  expect(sounding).toHaveLength(1);
});

test('scrolling away stops following the playhead, and Follow brings it back', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(notePlayed());
  const follow = screen.getByRole('button', { name: 'Follow' });
  const scroller = document.querySelector('.live-score-scroll');
  if (scroller === null) throw new Error('no score to scroll');

  scroller.scrollLeft = 300;
  fireEvent.scroll(scroller);
  expect(follow.getAttribute('aria-pressed')).toBe('false');

  fireEvent.click(follow);
  expect(follow.getAttribute('aria-pressed')).toBe('true');
});

test('clicking a note, or Enter on it, shows the block that played it', async () => {
  const shown: string[] = [];
  const liveScore = await showLiveScore((base) => {
    base.showBlock = (id) => shown.push(id);
  });
  await liveScore.send(notePlayed({ drums: ['drums.snare'], drumBlocks: ['d1'] }));

  fireEvent.click(document.querySelector('[data-block="p1"]') ?? document.body);
  fireEvent.keyDown(document.querySelector('[data-block="d1"]') ?? document.body, { key: 'Enter' });

  expect(shown).toEqual(['p1', 'd1']);
});
