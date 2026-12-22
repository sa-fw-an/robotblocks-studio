import type { BlockCtx } from '@rbs/plugin-api';
import type { MoveTiming, MusicNotesService, NoteTimesHearer } from '../music/services';
import type { StageDrawing, StageService } from '../stage/services';
import memory from './memory';
import type { NoteStep, Turtle } from './memory';
import { linesWithPens } from './hollow-outline';
import { linesAlong, pointAfter, travelLength } from './travel';
import { showTurtleAt } from './sprites';
import { findTurtle, normalHeading, penOf, turtleOfStack } from './turtles';

// A move inside a note is drawn in pieces, one about every 50 ms, so it grows across the note.
const PIECE_SECONDS = 0.05;
// A limit, so a very long note can't book thousands of pieces.
const MOST_PIECES = 64;

function moveTiming(ctx: BlockCtx): MoveTiming {
  return ctx.service<MusicNotesService | undefined>('music.notes')?.moveTiming(ctx) ?? 'at-once';
}

/** Whether a move made now waits for the times of a note: inside one, or between the notes of a tie or tuplet. */
export function isWaitingForNote(ctx: BlockCtx): boolean {
  return moveTiming(ctx) !== 'at-once';
}

/** Keeps one move or turn to draw once its note's times are known. */
export function keepNoteStep(ctx: BlockCtx, step: Omit<NoteStep, 'isInstant' | 'note'>): void {
  const isInstant = moveTiming(ctx) === 'between-notes';
  ctx.memory(memory).noteSteps.push({ ...step, isInstant, note: null });
}

/** Keeps a drawing that goes with no move, like a clear, to draw as its note starts. */
export function keepDrawing(ctx: BlockCtx, turtle: Turtle, drawing: StageDrawing): void {
  const { stack, x, y, heading } = turtle;
  ctx.memory(memory).noteSteps.push({
    stack,
    pieces: [],
    look: { pen: penOf(turtle), outlineWidth: null },
    end: { x, y },
    heading,
    turned: 0,
    drawingsAfter: [drawing],
    isInstant: true,
    note: null,
  });
}

/** While moves wait for a note, keeps a fill or words to draw once the last move kept for that note is whole, or as
 * the note starts when there is none. False outside a note, so the caller draws them now. */
export function drawAfterNoteMoves(ctx: BlockCtx, drawing: StageDrawing): boolean {
  if (!isWaitingForNote(ctx)) return false;
  const steps = ctx.memory(memory).noteSteps;
  const last = steps.findLast((step) => step.note === null && step.pieces.length > 0);
  if (last === undefined) keepDrawing(ctx, findTurtle(ctx), drawing);
  else last.drawingsAfter.push(drawing);
  return true;
}

// Each piece shows the lines from the start up to where the turtle has got to. A line still growing replaces
// the one before it, and is drawn for good once it is whole, so the picture ends with one line per line drawn.
function drawLinesUpTo(ctx: BlockCtx, step: NoteStep, time: number, progress: Progress): void {
  const stage = ctx.service<StageService>('stage');
  const lines = linesWithPens(linesAlong(step.pieces, 0, progress.distance), step.look);
  lines.forEach(({ points, pen }, index) => {
    const isGrowing = index === lines.length - 1 && !progress.isDone;
    if (index < progress.linesDone) return;
    if (!isGrowing) progress.linesDone = index + 1;
    const line = { kind: 'line', points, pen, owner: step.stack } as const;
    stage.draw(time, isGrowing ? { ...line, isGrowing } : line);
  });
}

// How far the turtle has got along a step, and how many of its lines are drawn for good.
type Progress = { distance: number; isDone: boolean; linesDone: number };

// Each piece draws the next part of the lines, in the order the turtle went, and puts the turtle where it has got to.
function drawStep(ctx: BlockCtx, step: NoteStep, at: number, seconds: number): void {
  const stage = ctx.service<StageService>('stage');
  const turtle = turtleOfStack(ctx, step.stack);
  const length = travelLength(step.pieces);
  const count = Math.min(MOST_PIECES, Math.max(1, Math.ceil(seconds / PIECE_SECONDS)));
  const progress: Progress = { distance: 0, isDone: false, linesDone: 0 };
  for (let index = 0; index < count; index++) {
    const time = at + (index / count) * seconds;
    progress.distance = (length * (index + 1)) / count;
    progress.isDone = index === count - 1;
    drawLinesUpTo(ctx, step, time, progress);
    const share = (index + 1) / count;
    const heading = normalHeading(step.heading - step.turned * (1 - share));
    showTurtleAt(stage, turtle, time, {
      ...pointAfter(step.pieces, length * share, step.end),
      heading,
    });
  }
  const lastTime = at + ((count - 1) / count) * seconds;
  for (const drawing of step.drawingsAfter) stage.draw(lastTime, drawing);
}

// The steps kept since the last note belong to the note just built.
function giveStepsToNote(ctx: BlockCtx, note: number): void {
  for (const step of ctx.memory(memory).noteSteps) step.note ??= note;
}

/** Draws the moves and turns kept for a note: those made before it as it starts, then those made inside it
 * one after another, each over an equal share of the note. */
function drawNoteSteps(ctx: BlockCtx, note: number, start: number, end: number): void {
  const modes = ctx.memory(memory);
  const steps = modes.noteSteps.filter((step) => step.note === note);
  if (steps.length === 0) return;
  modes.noteSteps = modes.noteSteps.filter((step) => step.note !== note);
  for (const step of steps.filter((each) => each.isInstant)) drawStep(ctx, step, start, 0);
  const sharing = steps.filter((step) => !step.isInstant);
  const share = (end - start) / sharing.length;
  sharing.forEach((step, index) => {
    drawStep(ctx, step, start + index * share, share);
  });
}

/** What turtle does as music builds and times a thread's notes. */
export const noteTimesHearer: NoteTimesHearer = {
  noteBuilt: giveStepsToNote,
  noteTimed: drawNoteSteps,
};
