import type { StageEdgeSide, StageGridMark, StageRowGrid } from '../stage/services';
import {
  STAFF_GUIDE_COLOR,
  STAFF_LABEL_BOX_COLOR,
  STAFF_LINE_COLOR,
  STAFF_MARK_COLOR,
} from './colors';
import type { KeySign } from './key-signature';
import { LETTERS } from './pitch-names';
import { BASS_CLEF, C_CLEF, TREBLE_CLEF } from './staff-clefs';

/** The staffs `show-staff` can show, as v3's grid block names them. */
export const STAFF_NAMES = ['treble', 'grand', 'mezzo-soprano', 'alto', 'tenor', 'bass'] as const;
export type StaffName = (typeof STAFF_NAMES)[number];

/** On a staff, each line or space is one letter higher, 12.5 stage units apart, with C4 at y 0, as in v3. */
export const STAFF_STEP_HEIGHT = 12.5;

/** Where a column of labels sits: by which edge, and how far in its words and boxes are. */
type Label = { edge: StageEdgeSide; textX: number; boxX: number; boxWidth: number };

// Sizes in stage units, from v3's staff pictures (v3 js/artwork.js TREBLE and GRAND_G).
const TOP_LINE_STEPS = 8;
const GUIDE_STEPS_BEYOND = 6;
const LINE_WIDTH = 3;
const LABEL_SIZE = 10;
const LABEL_BASELINE_DROP = 3.5;
const NAME_LABEL: Label = { edge: 'left', textX: 6, boxX: 10, boxWidth: 20 };
const NUMBER_LABEL: Label = { edge: 'right', textX: -6, boxX: -20, boxWidth: 32 };
const SIGN_SIZE = 48;
const SIGN_SPACING = 15;
const SHARP = { text: '♯', x: 100, baselineDrop: 15 };
const FLAT = { text: '♭', x: 104, baselineDrop: 9 };

/** One five-line staff: where its bottom line is, its clef, and where each sharp and flat of a key signature sits. */
type Staff = {
  // In staff steps above C4, like every height here.
  bottomLine: number;
  clef: string;
  // In the order sharps (F C G D A E B) and flats (B E A D G C F) are added.
  sharpSteps: readonly number[];
  flatSteps: readonly number[];
};

// The sign heights follow v3's, which moves its treble signs down by octaves (v3 js/activity.js).
const TREBLE: Staff = {
  bottomLine: 2,
  clef: TREBLE_CLEF,
  sharpSteps: [10, 7, 11, 8, 5, 9, 6],
  flatSteps: [6, 9, 5, 8, 4, 7, 3],
};
const MEZZO_SOPRANO: Staff = {
  bottomLine: -2,
  clef: C_CLEF,
  sharpSteps: [3, 0, 4, 1, 5, 2, 6],
  flatSteps: [6, 2, 5, 1, 4, 0, 3],
};
const ALTO: Staff = {
  bottomLine: -4,
  clef: C_CLEF,
  sharpSteps: [3, 0, 4, 1, -2, 2, -1],
  flatSteps: [-1, 2, -2, 1, -3, 0, -4],
};
const TENOR: Staff = {
  bottomLine: -6,
  clef: C_CLEF,
  sharpSteps: [-4, 0, -3, 1, -2, 2, -1],
  flatSteps: [-1, 2, -2, 1, -3, 0, -4],
};
const BASS: Staff = {
  bottomLine: -10,
  clef: BASS_CLEF,
  sharpSteps: [-4, -7, -3, -6, -9, -5, -8],
  flatSteps: [-8, -5, -9, -6, -10, -7, -11],
};
const STAFFS: Record<StaffName, readonly Staff[]> = {
  treble: [TREBLE],
  grand: [TREBLE, BASS],
  'mezzo-soprano': [MEZZO_SOPRANO],
  alto: [ALTO],
  tenor: [TENOR],
  bass: [BASS],
};

function heightOf(step: number): number {
  return step * STAFF_STEP_HEIGHT;
}

// Every other step is a line; the steps between are spaces.
function linesFrom(lowest: number, highest: number): number[] {
  const lines: number[] = [];
  for (let step = lowest; step <= highest; step += 2) lines.push(heightOf(step));
  return lines;
}

// A box sits behind each label, so the lines don't run through its words.
function labelMarks(label: Label, y: number, text: string): StageGridMark[] {
  const { edge } = label;
  const size = LABEL_SIZE;
  return [
    {
      kind: 'box',
      edge,
      at: { x: label.boxX, y },
      width: label.boxWidth,
      height: size,
      color: STAFF_LABEL_BOX_COLOR,
    },
    {
      kind: 'text',
      edge,
      at: { x: label.textX, y: y - LABEL_BASELINE_DROP },
      text,
      size,
      color: STAFF_MARK_COLOR,
    },
  ];
}

// Each line and space shows its letter by the left edge and its height by the right edge.
function stepLabels(step: number): StageGridMark[] {
  const y = heightOf(step);
  const letter = LETTERS[((step % LETTERS.length) + LETTERS.length) % LETTERS.length] ?? 'C';
  return [...labelMarks(NAME_LABEL, y, letter), ...labelMarks(NUMBER_LABEL, y, String(y))];
}

// Each sign sits a little to the right of the one before, as in a printed key signature.
function signMark(staff: Staff, sign: KeySign, place: number): StageGridMark {
  const look = sign.isSharp ? SHARP : FLAT;
  const steps = sign.isSharp ? staff.sharpSteps : staff.flatSteps;
  return {
    kind: 'text',
    edge: 'left',
    at: {
      x: look.x + place * SIGN_SPACING,
      y: heightOf(steps[sign.order] ?? 0) - look.baselineDrop,
    },
    text: look.text,
    size: SIGN_SIZE,
    color: STAFF_MARK_COLOR,
  };
}

/** The picture of a staff grid, like v3's: guide lines, the staff lines, clefs, a name and height for each step, then the key signature. */
export function staffGrid(name: StaffName, signs: readonly KeySign[]): StageRowGrid {
  const staffs = STAFFS[name];
  const lowest = Math.min(...staffs.map((staff) => staff.bottomLine));
  const highest = Math.max(...staffs.map((staff) => staff.bottomLine)) + TOP_LINE_STEPS;
  const guides = linesFrom(lowest - GUIDE_STEPS_BEYOND, highest + GUIDE_STEPS_BEYOND);
  const staffLines = staffs.flatMap((staff) =>
    linesFrom(staff.bottomLine, staff.bottomLine + TOP_LINE_STEPS),
  );
  const labels: StageGridMark[] = [];
  for (let step = lowest; step <= highest; step += 1) labels.push(...stepLabels(step));
  return {
    rows: [
      ...guides.map((y) => ({ y, color: STAFF_GUIDE_COLOR, width: LINE_WIDTH })),
      ...staffLines.map((y) => ({ y, color: STAFF_LINE_COLOR, width: LINE_WIDTH })),
    ],
    marks: [
      ...staffs.map((staff): StageGridMark => {
        return { kind: 'shape', edge: 'left', path: staff.clef, color: STAFF_MARK_COLOR };
      }),
      ...labels,
      ...signs.flatMap((sign, place) => staffs.map((staff) => signMark(staff, sign, place))),
    ],
  };
}
