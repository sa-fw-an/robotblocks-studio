import type { BlockCtx } from '@rbs/plugin-api';
import type { MusicNotesService } from '../music/services';
import type { StageService } from '../stage/services';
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

// Each piece draws the next part of the lines, in the order the turtle went, and puts the turtle where it has got to.
function drawStep(ctx: BlockCtx, step: NoteStep, at: number, seconds: number): void {
  const stage = ctx.service<StageService>('stage');
  const turtle = turtleOfStack(ctx, step.stack);
  const length = travelLength(step.pieces);
  const count = Math.min(MOST_PIECES, Math.max(1, Math.ceil(seconds / PIECE_SECONDS)));
  for (let index = 0; index < count; index++) {
    const time = at + (index / count) * seconds;
    const lines = linesAlong(step.pieces, (length * index) / count, (length * (index + 1)) / count);
    for (const { points, pen } of linesWithPens(lines, step.look)) {
      stage.draw(time, { kind: 'line', points, pen, owner: step.stack });
    }
    const share = (index + 1) / count;
    const heading = normalHeading(step.heading - step.turned * (1 - share));
    showTurtleAt(ctx, turtle, time, {
      ...pointAfter(step.pieces, length * share, step.end),
      heading,
    });
  }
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
