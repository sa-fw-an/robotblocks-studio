import { expect, test } from 'vitest';
import { cutSong } from '../cut-song';
import { barAt, wholePart } from '../song';
import type { PracticeSong } from '../song';
import { countInFor } from '../song-line';
import { makeSteadyClock } from '../steady-clock';
import { summarize } from '../summary';
import type { NoteResults } from '../judge';
import { barsOf, makeSong, noteAt, soundAt } from './make-song';

// One note at the start of each of these bars, two seconds to the bar.
function songOfBars(count: number) {
  const starts = Array.from({ length: count }, (_bar, index) => index * 2);
  return makeSong(
    starts.map((at) => noteAt(at, 48, 2)),
    starts.map((at) => soundAt(at)),
  );
}

function summarizeGo(song: PracticeSong, results: NoteResults) {
  return summarize({ song, results, hasPresses: true });
}

const PLAYED = { kind: 'played', late: 0 } as const;
const MISSED = { kind: 'missed' } as const;

test('a cut song holds only the asked bars, with one quiet bar between two pieces', () => {
  const cut = cutSong(songOfBars(8), [
    { first: 3, last: 4 },
    { first: 7, last: 7 },
  ]);

  expect(cut.notes.map(({ at }) => at)).toEqual([0, 2, 6]);
  expect(cut.sounds.map(({ at }) => at)).toEqual([0, 2, 6]);
  expect(cut.bars.map(({ number, at }) => [number, at])).toEqual([
    [3, 0],
    [4, 2],
    [7, 6],
  ]);
  expect(cut.endAt).toBe(8);
});

test('bars that are not in the song cut nothing', () => {
  expect(cutSong(songOfBars(2), [{ first: 9, last: 9 }]).notes).toEqual([]);
});

test('a part that comes in late starts one bar before its first note', () => {
  const part = { stack: 's', name: '', notes: [noteAt(20.5, 48)], bars: barsOf(20) };

  expect(
    wholePart({ parts: [part], sounds: [], isCut: false, hasFailed: false }, part).startAt,
  ).toBe(18);
});

test('a time on a bar line is in the bar it starts, even when rounding left it a little short', () => {
  expect(barAt(barsOf(3), 2)?.number).toBe(2);
  expect(barAt(barsOf(3), 1.9999999)?.number).toBe(2);
  expect(barAt(barsOf(3), 1.9)?.number).toBe(1);
});

test('the count-in clicks at the beat, in halves when it is very slow, and 4 times for an odd bar', () => {
  expect(countInFor({ beats: 3, seconds: 1.5 }, 1)).toEqual({ beats: 3, beatSeconds: 0.5 });
  expect(countInFor({ beats: 4, seconds: 8 }, 1)).toEqual({ beats: 4, beatSeconds: 1 });
  expect(countInFor({ beats: 4, seconds: 0.4 }, 1).beatSeconds).toBeCloseTo(0.4);
  expect(countInFor({ beats: 13, seconds: 6.5 }, 1)).toEqual({ beats: 4, beatSeconds: 0.5 });
  expect(countInFor({ beats: 4, seconds: 0 }, 1)).toEqual({ beats: 4, beatSeconds: 1 });
});

test('the summary counts what was played and names the bars to play again, joined when they follow on', () => {
  const results: NoteResults = [PLAYED, MISSED, MISSED, PLAYED, MISSED, undefined];

  expect(summarizeGo(songOfBars(6), results)).toEqual({
    noteCount: 5,
    hasPresses: true,
    playedCount: 2,
    isWhole: false,
    onBeatCount: 2,
    leaning: undefined,
    barsAgain: [
      { first: 2, last: 3 },
      { first: 5, last: 5 },
    ],
  });
});

test('somebody who played no note yet gets no bars to play again', () => {
  expect(summarizeGo(songOfBars(2), [MISSED, MISSED]).barsAgain).toEqual([]);
});

test('a bar the song waited long for is worth another go', () => {
  const results: NoteResults = [PLAYED, { kind: 'played', late: 4 }];

  expect(summarizeGo(songOfBars(2), results).barsAgain).toEqual([{ first: 2, last: 2 }]);
});

test('the summary says which way the notes lean only when most of them do', () => {
  const late = { kind: 'played', late: 0.12 } as const;
  const early = { kind: 'played', late: -0.12 } as const;

  expect(summarizeGo(songOfBars(4), [late, late, late, PLAYED]).leaning).toBe('late');
  expect(summarizeGo(songOfBars(4), [early, early, PLAYED, late]).leaning).toBe('early');
  expect(summarizeGo(songOfBars(4), [late, PLAYED, PLAYED, PLAYED]).leaning).toBeUndefined();
  expect(summarizeGo(songOfBars(2), [late, late]).leaning).toBeUndefined();
});

test('the steady clock evens out small steps of the sound clock but follows a jump', () => {
  const clock = makeSteadyClock(100, 0);
  clock.update(100.016, 0.022);
  expect(clock.heardAt(100.016)).toBeCloseTo(0.0163, 4);

  clock.update(130, 0.03);

  expect(clock.heardAt(130)).toBeCloseTo(0.03);
});

test('a go counts as whole only when every note of the song came by', () => {
  expect(summarizeGo(songOfBars(3), [PLAYED, PLAYED, PLAYED]).isWhole).toBe(true);
  expect(summarizeGo(songOfBars(3), [PLAYED, PLAYED, undefined]).isWhole).toBe(false);
});
