// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { makeFraction } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import type { ScoreChange, ScoreKey, ScorePart, WrittenNote } from '../../score/services';
import { barStarts } from '../bars';
import { staffRooms } from '../bar-room';
import { changeRoom } from '../change-room';
import { EVEN_TIMELINE, makeTimeline, timeX } from '../timeline';
import { TimelineContext } from '../tools/timeline-context';
import { WrittenStaff } from '../tools/written-staff';
import { planWrittenStaff } from '../written-staff-plan';
import { drawnPlace } from './drawn-place';

afterEach(cleanup);

const C_MAJOR: ScoreKey = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const D_MAJOR: ScoreKey = { tonic: { step: 'D', alter: 0 }, mode: 'major', fifths: 2 };
const FOUR_FOUR = { beatsPerBar: 4, beatValue: makeFraction(1, 4), top: 4, bottom: 4 };
const THREE_FOUR = { beatsPerBar: 3, beatValue: makeFraction(1, 4), top: 3, bottom: 4 };
const LABELS = { words: (key: string) => key, threadName: '' };
// The gap an accidental leaves before its head, as the heads draw it.
const ACCIDENTAL_GAP = 11;

// A whole note of G4 sounding from `at` for 2 seconds.
function wholeNote(at: number, change?: ScoreChange): WrittenNote {
  const value = makeFraction(1, 1);
  const pitches = [{ step: 'G', alter: 0, octave: 4 }];
  const source = { at, seconds: 2, block: 'n1', pitchBlocks: ['p1'], drumBlocks: [] };
  const note = { pitches, drums: [], value, dots: 0, length: value, isTiedToNext: false, source };
  return change === undefined ? note : { ...note, change };
}

// Draws a staff the way a thread draws it: its bar lines leave the room each change takes. Gives its timeline.
function drawStaff(part: ScorePart) {
  const plan = planWrittenStaff(part, 'pitch', 90);
  const barNotes = plan.notes.map((note, index) => {
    return { start: note.at, bar: note.bar, room: changeRoom(plan.notes, index, true) };
  });
  const barLines = barStarts(barNotes);
  const timeline = makeTimeline(staffRooms(plan, barLines));
  render(
    <TimelineContext value={timeline}>
      <WrittenStaff plan={plan} barLines={barLines} width={600} labels={LABELS} hasTempo={false} />
    </TimelineContext>,
  );
  return timeline;
}

function rightmost(selector: string): number {
  const xs = [...document.querySelectorAll(selector)].map((found) =>
    Number(found.getAttribute('x')),
  );
  return Math.max(...xs);
}

test("a key and meter change at a bar line sit after the line and end before the bar's first note", () => {
  const change = { key: D_MAJOR, meter: THREE_FOUR };
  const measures = [{ notes: [wholeNote(0)] }, { notes: [wholeNote(2, change)] }];

  drawStaff({ name: '', clef: 'treble', key: C_MAJOR, meter: FOUR_FOUR, measures });

  const barLine = Number(document.querySelector('.live-score-bar line')?.getAttribute('x1'));
  const signXs = [...document.querySelectorAll('.live-score-sign')].map(
    (sign) => drawnPlace(sign).x,
  );
  expect(signXs.length).toBeGreaterThan(0);
  expect(Math.min(...signXs)).toBeGreaterThan(barLine);
  expect(rightmost('.live-score-time')).toBeLessThan(timeX(EVEN_TIMELINE, 2) - ACCIDENTAL_GAP);
});

// A short note of G4 sounding from `at`, an eighth or shorter.
function shortNote(at: number, bottom: number, change?: ScoreChange): WrittenNote {
  const value = makeFraction(1, bottom);
  return { ...wholeNote(at, change), value, length: value };
}

test('after a very short note, a new key and meter still fit between it and the next note', () => {
  const change = { key: D_MAJOR, meter: THREE_FOUR };
  const measures = [
    { notes: [shortNote(0, 32), shortNote(0.05, 32)] },
    { notes: [shortNote(0.1, 32, change)] },
  ];

  const timeline = drawStaff({
    name: '',
    clef: 'treble',
    key: C_MAJOR,
    meter: FOUR_FOUR,
    measures,
  });

  const flagEnds = [...document.querySelectorAll('.live-score-stem line')]
    .map((line) => Number(line.getAttribute('x2')))
    .filter((x) => x < timeX(timeline, 0.05) + 20);
  const barLine = Number(document.querySelector('.live-score-bar line')?.getAttribute('x1'));
  expect(barLine).toBeGreaterThan(Math.max(...flagEnds));
  expect(rightmost('.live-score-time')).toBeLessThan(timeX(timeline, 0.1) - ACCIDENTAL_GAP);
});

test('a new key in the middle of a bar fits between two very short notes', () => {
  const change = { key: D_MAJOR };
  const measures = [{ notes: [shortNote(0, 32), shortNote(0.05, 32, change)] }];

  const timeline = drawStaff({
    name: '',
    clef: 'treble',
    key: C_MAJOR,
    meter: FOUR_FOUR,
    measures,
  });

  const signXs = [...document.querySelectorAll('.live-score-sign')].map(
    (sign) => drawnPlace(sign).x,
  );
  expect(signXs).toHaveLength(2);
  expect(Math.min(...signXs)).toBeGreaterThan(timeX(timeline, 0) + ACCIDENTAL_GAP);
  expect(Math.max(...signXs)).toBeLessThan(timeX(timeline, 0.05) - ACCIDENTAL_GAP);
});

test('on a grand staff the key signs of both staves line up, one above the other', () => {
  const low = { ...wholeNote(2), pitches: [{ step: 'C', alter: 0, octave: 3 }] };
  const measures = [{ notes: [wholeNote(0)] }, { notes: [low] }];

  drawStaff({ name: '', clef: 'treble', key: D_MAJOR, meter: FOUR_FOUR, measures });

  const xs = [...document.querySelectorAll('.live-score-sign[data-alter="1"]')].map(
    (sign) => drawnPlace(sign).x,
  );
  expect(xs).toHaveLength(4);
  expect(new Set(xs).size).toBe(2);
});

test("on a grand staff the opening tempo mark starts inside the timeline, not under the staff's name", () => {
  const low = { ...wholeNote(2), pitches: [{ step: 'C', alter: 0, octave: 3 }] };
  const measures = [{ notes: [wholeNote(0)] }, { notes: [low] }];
  const part: ScorePart = { name: '', clef: 'treble', key: D_MAJOR, meter: FOUR_FOUR, measures };
  const plan = planWrittenStaff(part, 'pitch', 120);

  render(<WrittenStaff plan={plan} barLines={[]} width={600} labels={LABELS} hasTempo={true} />);

  const tempo = document.querySelector('.live-score-tempo');
  expect(plan.clef).toBe('grand');
  expect(Number(tempo?.getAttribute('x'))).toBeGreaterThanOrEqual(0);
});

test("2 beats of 3/8 show as a 6/8 time signature, by the score service's rule", () => {
  const sixEight = { beatsPerBar: 2, beatValue: makeFraction(3, 8), top: 6, bottom: 8 };
  const measures = [{ notes: [wholeNote(0)] }];

  drawStaff({ name: '', clef: 'treble', key: C_MAJOR, meter: sixEight, measures });

  const numbers = [...document.querySelectorAll('.live-score-time')];
  expect(numbers.map((number) => number.textContent)).toEqual(['6', '8']);
});
