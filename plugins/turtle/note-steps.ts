import type { BlockCtx } from '@rbs/plugin-api';
import type { MusicNotesService } from '../music/services';
import type { StageDrawing, StageService } from '../stage/services';
import memory from './memory';
import type { NoteStep } from './memory';
import { linesWithPens } from './hollow-outline';
import { linesAlong, pointAfter, travelLength } from './travel';
import { showTurtleAt } from './sprites';
import { normalHeading, turtleOfStack } from './turtles';

// A move inside a note is drawn in pieces, one about every 50 ms, so it grows across the note.
const PIECE_SECONDS = 0.05;
// A limit, so a very long note can't book thousands of pieces.
const MOST_PIECES = 64;

/** Whether this thread is running the blocks inside a note, so its moves wait for the note's times. */
export function isInNote(ctx: BlockCtx): boolean {
  return ctx.service<MusicNotesService | undefined>('music.notes')?.isBuilding(ctx) === true;
}

/** Keeps one move or turn made inside a note, to draw once the note's times are known. */
export function keepNoteStep(ctx: BlockCtx, step: NoteStep): void {
  ctx.memory(memory).noteSteps.push(step);
}

/** Inside a note, keeps a fill or words to draw once the last move kept before them is whole. False when there is
 * no such move, outside a note too, so the caller draws them now. */
export function drawAfterNoteMoves(ctx: BlockCtx, drawing: StageDrawing): boolean {
  if (!isInNote(ctx)) return false;
  const last = ctx.memory(memory).noteSteps.findLast((step) => step.pieces.length > 0);
  if (last === undefined) return false;
  last.drawingsAfter.push(drawing);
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

/** Draws the moves and turns kept inside a note one after another, each over an equal share of the note. */
export function drawNoteSteps(ctx: BlockCtx, start: number, end: number): void {
  const modes = ctx.memory(memory);
  const steps = modes.noteSteps;
  if (steps.length === 0) return;
  modes.noteSteps = [];
  const share = (end - start) / steps.length;
  steps.forEach((step, index) => {
    drawStep(ctx, step, start + index * share, share);
  });
}
