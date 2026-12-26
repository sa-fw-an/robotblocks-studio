import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import type { StageGridMark, StageGridsService, StageRowGrid } from '../../stage/services';
import setKey from '../blocks/set-key';
import showStaff from '../blocks/show-staff';
import { STAFF_GUIDE_COLOR, STAFF_LINE_COLOR } from '../colors';
import { BASS_CLEF, C_CLEF, TREBLE_CLEF } from '../staff-clefs';
import { makeFakeWorld, runBlock } from './fake-world';

function startWorld() {
  const shown: { at: number; grid: StageRowGrid }[] = [];
  const grids: StageGridsService = {
    showRowGrid: (at, grid) => shown.push({ at, grid }),
    offerGrids: () => {},
  };
  const world = makeFakeWorld({ services: { 'stage.grids': grids } });
  return { world, shown };
}

function showStaffIn(staff: string, key = 'C', mode = 'major'): StageRowGrid {
  const { world, shown } = startWorld();
  runBlock(setKey, world, { key, mode });
  runBlock(showStaff, world, { staff });
  const grid = shown[0]?.grid;
  if (grid === undefined) throw new Error('show-staff showed no grid');
  return grid;
}

function staffLines(grid: StageRowGrid): number[] {
  return grid.rows.filter((row) => row.color === STAFF_LINE_COLOR).map((row) => row.y);
}

function clefs(grid: StageRowGrid): string[] {
  return grid.marks.flatMap((mark) => (mark.kind === 'shape' ? [mark.path] : []));
}

function signs(grid: StageRowGrid): Extract<StageGridMark, { kind: 'text' }>[] {
  return grid.marks.flatMap((mark) =>
    mark.kind === 'text' && ['♯', '♭'].includes(mark.text) ? [mark] : [],
  );
}

test.each([
  { staff: 'treble', lines: [25, 50, 75, 100, 125], clefs: [TREBLE_CLEF] },
  { staff: 'mezzo-soprano', lines: [-25, 0, 25, 50, 75], clefs: [C_CLEF] },
  { staff: 'alto', lines: [-50, -25, 0, 25, 50], clefs: [C_CLEF] },
  { staff: 'tenor', lines: [-75, -50, -25, 0, 25], clefs: [C_CLEF] },
  { staff: 'bass', lines: [-125, -100, -75, -50, -25], clefs: [BASS_CLEF] },
  {
    staff: 'grand',
    lines: [25, 50, 75, 100, 125, -125, -100, -75, -50, -25],
    clefs: [TREBLE_CLEF, BASS_CLEF],
  },
])('the $staff staff draws its five lines with C4 at y 0, and its clef', (expected) => {
  const grid = showStaffIn(expected.staff);

  expect(staffLines(grid)).toEqual(expected.lines);
  expect(clefs(grid)).toEqual(expected.clefs);
});

test('guide lines reach three lines past the staff', () => {
  const guides = showStaffIn('treble').rows.filter((row) => row.color === STAFF_GUIDE_COLOR);

  expect(guides.map((row) => row.y)).toEqual([-50, -25, 0, 25, 50, 75, 100, 125, 150, 175, 200]);
});

test('each line and space shows its letter by the left edge and its height by the right', () => {
  const words = showStaffIn('treble').marks.flatMap((mark) =>
    mark.kind === 'text' ? [`${mark.edge} ${mark.text}`] : [],
  );

  expect(words.slice(0, 4)).toEqual(['left E', 'right 25', 'left F', 'right 37.5']);
  expect(words.slice(-2)).toEqual(['left F', 'right 125']);
});

test('in C major there is no key signature', () => {
  expect(signs(showStaffIn('treble'))).toEqual([]);
});

test('the key signature follows the key: G major has one sharp on the top line, F5', () => {
  const [sharp] = signs(showStaffIn('treble', 'G'));

  expect(sharp?.text).toBe('♯');
  expect(sharp?.at.y).toBe(125 - 15);
});

test('F major has one flat on B4, the middle line', () => {
  const [flat] = signs(showStaffIn('treble', 'F'));

  expect(flat?.text).toBe('♭');
  expect(flat?.at.y).toBe(75 - 9);
});

test('each sign sits to the right of the one before', () => {
  const xs = signs(showStaffIn('treble', 'D')).map((sign) => sign.at.x);

  expect(xs).toEqual([100, 115]);
});

test('F♯ major shows six sharps, E♯ too, as each letter is used once', () => {
  expect(signs(showStaffIn('alto', 'F#'))).toHaveLength(6);
});

test('D minor shows one flat, and the grand staff shows it on both staffs', () => {
  const flats = signs(showStaffIn('grand', 'D', 'minor'));

  expect(flats.map((flat) => flat.at.y)).toEqual([75 - 9, -100 - 9]);
});

test('harmonic minor keeps the natural minor signature: A harmonic minor has none, D one flat', () => {
  expect(signs(showStaffIn('treble', 'A', 'harmonic-minor'))).toEqual([]);
  const dSigns = signs(showStaffIn('treble', 'D', 'harmonic-minor'));

  expect(dSigns.map((sign) => sign.text)).toEqual(['♭']);
});

test('C locrian has the five flats of D♭ major', () => {
  const marks = signs(showStaffIn('treble', 'C', 'locrian'));

  expect(marks.map((sign) => sign.text)).toEqual(['♭', '♭', '♭', '♭', '♭']);
});

test('show-staff books the grid at the thread’s time', () => {
  const { world, shown } = startWorld();
  world.now = 2;

  runBlock(showStaff, world, { staff: 'bass' });

  expect(shown.map((booking) => booking.at)).toEqual([2]);
});

test('without the stage plugin show-staff stops with an error', () => {
  const world = makeFakeWorld();

  expect(() => runBlock(showStaff, world, { staff: 'treble' })).toThrow(
    new FakeFailure('needsPlugin', { plugin: 'stage' }),
  );
});

test('a staff that isn’t one of the choices stops with an error', () => {
  const { world } = startWorld();

  expect(() => runBlock(showStaff, world, { staff: 'soprano' })).toThrow(
    new FakeFailure('notChoice', { value: 'soprano' }),
  );
});

test('label boxes reach the edges, so no bit of line shows past them', () => {
  const boxes = showStaffIn('treble').marks.flatMap((mark) => (mark.kind === 'box' ? [mark] : []));

  const outerSides = boxes.map((box) =>
    box.edge === 'left' ? box.at.x - box.width / 2 : box.at.x + box.width / 2,
  );
  expect(new Set(outerSides)).toEqual(new Set([0]));
});
