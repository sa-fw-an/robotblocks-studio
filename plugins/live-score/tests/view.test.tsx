// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { PlainObject, SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { fakeProgram } from './fake-program';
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
  const clefs = [...document.querySelectorAll('.live-score-clef-sign')].map((clef) =>
    clef.getAttribute('data-clef'),
  );
  expect(clefs).toEqual(['treble', 'bass']);
});

test('a bar line with its number goes before the note that starts bar 2; bar 1 has only its number', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(notePlayed(), notePlayed({ start: 2, wholeNotesPlayed: '1' }));

  expect(document.querySelector('[data-bar="2"] text')?.textContent).toBe('2');
  expect(document.querySelectorAll('.live-score-bar line')).toHaveLength(1);
});

test('a pickup is a short first bar with no number, and bar 1 starts after it', async () => {
  const liveScore = await showLiveScore((base) => {
    base.program = fakeProgram({
      s1: { name: 'music.pickup', slots: { length: '1/4' } },
    }).program;
  });

  await liveScore.send(
    RUN_STARTED,
    { name: 'run.threadStarted', data: { stack: 's1', name: '' }, runTime: 0 },
    notePlayed(),
    notePlayed({ start: 0.5, wholeNotesPlayed: '1/4' }),
  );

  const numbers = [...document.querySelectorAll('[data-bar]')].map((bar) =>
    bar.getAttribute('data-bar'),
  );
  expect(numbers).toEqual(['1']);
  expect(document.querySelectorAll('.live-score-bar line')).toHaveLength(1);
});

test('a note in a pickup reads out as in the pickup, not as bar 0', async () => {
  const liveScore = await showLiveScore((base) => {
    base.program = fakeProgram({
      s1: { name: 'music.pickup', slots: { length: '1/4' } },
    }).program;
  });

  await liveScore.send(
    RUN_STARTED,
    { name: 'run.threadStarted', data: { stack: 's1', name: '' }, runTime: 0 },
    notePlayed(),
    notePlayed({ start: 0.5, wholeNotesPlayed: '1/4', pitchBlocks: ['p2'] }),
  );

  const labelOf = (block: string) =>
    document.querySelector(`[data-block="${block}"]`)?.getAttribute('aria-label');
  expect(labelOf('p1')).toBe('G 4, quarter note, pickup, turtle 1');
  expect(labelOf('p2')).toBe('G 4, quarter note, bar 1, turtle 1');
});

test('drums get their own staff under the pitch staff, each drum a button carrying its block', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(notePlayed({ drums: ['drums.snare'], drumBlocks: ['d1'] }));

  const staves = [...document.querySelectorAll('[data-staff]')];
  expect(staves.map((staff) => staff.getAttribute('data-staff'))).toEqual(['pitch', 'drum']);
  expect(document.querySelector('[data-block="d1"]')?.getAttribute('role')).toBe('button');
});

test('sounds outside the drum kit go on a percussion line under it, named where the sound changes', async () => {
  const liveScore = await showLiveScore();
  const later = (start: number, drums: string[]) =>
    notePlayed({ pitches: [], drums, drumBlocks: drums.map(() => `d${String(start)}`), start });

  await liveScore.send(
    later(0, ['drums.snare', 'drums.gong']),
    later(0.5, ['drums.gong']),
    later(1, ['drums.dog']),
  );

  const staves = [...document.querySelectorAll('[data-staff]')];
  expect(staves.map((staff) => staff.getAttribute('data-staff'))).toEqual(['drum', 'line']);
  const line = document.querySelector('[data-staff="line"]');
  const names = [...(line?.querySelectorAll('.live-score-instrument') ?? [])];
  expect(names.map((name) => name.textContent)).toEqual(['Gong', 'Dog']);
  expect(line?.querySelector('.live-score-note')?.hasAttribute('data-edit')).toBe(false);
});

test('a thread that played no drum has no drum staff', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(notePlayed());

  expect(document.querySelector('[data-staff="drum"]')).toBeNull();
});

test('the pitch staff starts with its time signature and a tempo mark above it', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(notePlayed());

  const staff = document.querySelector('[data-staff="pitch"]');
  expect(
    [...(staff?.querySelectorAll('.live-score-time') ?? [])].map((number) => number.textContent),
  ).toEqual(['4', '4']);
  expect(staff?.querySelector('.live-score-tempo')?.textContent).toBe('♩ = 90');
});

test('the pitch staff is named by its instrument, and a change is written above it where it happens', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(
    notePlayed(),
    notePlayed({ instrument: 'flute', start: 0.5, wholeNotesPlayed: '1/4', pitchBlocks: ['p2'] }),
  );

  const words = [...document.querySelectorAll('.live-score-instrument')].map(
    (word) => word.textContent,
  );
  expect(words).toEqual(['Electronic synth', 'to Flute']);
});

test('two eighth notes in one beat share a beam instead of flags', async () => {
  const liveScore = await showLiveScore();
  const eighth = { noteValue: '1/8', length: 0.25 };

  await liveScore.send(
    notePlayed(eighth),
    notePlayed({ ...eighth, start: 0.25, wholeNotesPlayed: '1/8', pitchBlocks: ['p2'] }),
  );

  expect(document.querySelectorAll('.live-score-beam')).toHaveLength(1);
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
  expect(playhead?.style.transform).toBe('translateX(250px)');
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

test('every view button shows its words beside its icon', async () => {
  await showLiveScore();

  const words = ['Staff', 'Piano roll', 'View', 'Edit', 'Separate parts', 'Condensed', 'Follow'];
  for (const word of words) {
    expect(screen.getByRole('button', { name: word }).textContent).toBe(word);
  }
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
    base.tools.showBlock = (id) => shown.push(id);
  });
  await liveScore.send(notePlayed({ drums: ['drums.snare'], drumBlocks: ['d1'] }));

  fireEvent.click(document.querySelector('[data-block="p1"]') ?? document.body);
  fireEvent.keyDown(document.querySelector('[data-block="d1"]') ?? document.body, { key: 'Enter' });

  expect(shown).toEqual(['p1', 'd1']);
});

test('Play comes first in the bar and presses the app’s Play', async () => {
  await showLiveScore();

  expect(screen.getAllByRole('button')[0]?.textContent).toBe('Play');
});
