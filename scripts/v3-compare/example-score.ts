import type { ExampleRecord } from './example-record.ts';
import { matchNotes } from './note-match.ts';
import type { NoteMatch } from './note-match.ts';

/** How close our run of an example is to v3's, from best to worst. */
export type Score = 'same' | 'small' | 'different' | 'broken' | 'needs input';

export type ExampleScore = {
  score: Score;
  notes: Score;
  drawing: Score;
  printed: Score;
  turtles: Score;
  match: NoteMatch;
  reasons: string[];
};

const SAME_GAP_MS = 30;
const SMALL_SHARE = 0.9;
const SAME_DRAWING_SHARE = 0.03;
const SMALL_DRAWING_SHARE = 0.15;
const SAME_PLACE = 1;
const ORDER: Score[] = ['same', 'small', 'different', 'broken', 'needs input'];

function scoreNotes(match: NoteMatch): Score {
  const most = Math.max(match.v3Count, match.oursCount);
  if (most === 0) return 'same';
  const alike = [match.matched, match.sameInstrument, match.sameLength];
  if (alike.every((count) => count === most) && match.medianGapMs <= SAME_GAP_MS) return 'same';
  return alike.every((count) => count >= most * SMALL_SHARE) ? 'small' : 'different';
}

// A drawing in another place or shape differs; the same shapes in other colours differ a little.
// When v3 ran out of time, ours may have drawn further, as v3 runs slower than it should.
function scoreDrawing(pictures: PictureShares, isV3Cut: boolean): Score {
  const { shapeShare, v3OnlyShare, colorShare } = pictures;
  const isFurther = isV3Cut && v3OnlyShare < SAME_DRAWING_SHARE;
  if (shapeShare >= SMALL_DRAWING_SHARE && !isFurther) return 'different';
  return shapeShare < SAME_DRAWING_SHARE && colorShare < SAME_DRAWING_SHARE ? 'same' : 'small';
}

// When v3 ran out of time, ours may have printed further, as v3 runs slower than it should.
function scorePrinted(v3: string[], allOurs: string[], isV3Cut: boolean): Score {
  const ours = isV3Cut ? allOurs.slice(0, v3.length) : allOurs;
  if (v3.join('\n') === ours.join('\n')) return 'same';
  const alike = v3.filter((line, index) => line === ours[index]).length;
  return v3.length === ours.length && alike >= v3.length * SMALL_SHARE ? 'small' : 'different';
}

// Only turtles that moved or turned are compared, by place, as the apps name turtles differently.
function movedPlaces(record: ExampleRecord): string[] {
  return record.turtles
    .filter(
      (turtle) =>
        Math.abs(turtle.x) + Math.abs(turtle.y) + Math.abs(turtle.heading % 360) > SAME_PLACE,
    )
    .map(
      (turtle) =>
        `${Math.round(turtle.x)},${Math.round(turtle.y)},${Math.round(((turtle.heading % 360) + 360) % 360)}`,
    )
    .toSorted();
}

function scoreTurtles(v3: ExampleRecord, ours: ExampleRecord): Score {
  return movedPlaces(v3).join(' ') === movedPlaces(ours).join(' ') ? 'same' : 'small';
}

function worst(scores: Score[]): Score {
  return scores.reduce(
    (worse, score) => (ORDER.indexOf(score) > ORDER.indexOf(worse) ? score : worse),
    'same',
  );
}

/** How the two drawings differ: see PictureDiff. */
type PictureShares = {
  v3Ink: number;
  oursInk: number;
  shapeShare: number;
  v3OnlyShare: number;
  colorShare: number;
};

/** What both runs did, and what the comparison knows about the example. */
export type Runs = {
  v3: ExampleRecord;
  ours: ExampleRecord;
  pictures: PictureShares;
  needsInput: boolean;
};

function hasOutput(record: ExampleRecord, ink: number): boolean {
  return record.notes.length > 0 || record.printed.length > 0 || ink > 0;
}

/** Scores one example: the worst of its notes, drawing, printing and turtles, or broken, or needs input. */
export function scoreExample(runs: Runs): ExampleScore {
  const { v3, ours } = runs;
  const match = matchNotes(v3.notes, ours.notes);
  const parts = {
    notes: scoreNotes(match),
    drawing: scoreDrawing(runs.pictures, !v3.isFinished),
    printed: scorePrinted(v3.printed, ours.printed, !v3.isFinished),
    turtles: scoreTurtles(v3, ours),
  };
  const reasons: string[] = [];
  if (ours.errors.length > 0) reasons.push(`ours failed: ${[...new Set(ours.errors)].join('; ')}`);
  if (hasOutput(v3, runs.pictures.v3Ink) && !hasOutput(ours, runs.pictures.oursInk)) {
    reasons.push('ours made nothing');
  }
  let score = worst(Object.values(parts));
  if (reasons.length > 0 && score !== 'same') score = 'broken';
  if (runs.needsInput) score = 'needs input';
  return { score, ...parts, match, reasons };
}
