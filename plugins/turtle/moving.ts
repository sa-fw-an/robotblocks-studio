import type { BlockCtx } from '@rbs/plugin-api';
import type { StagePoint, StageService } from '../stage/services';
import { wrapPoint } from './edges';
import { linesWithPens } from './hollow-outline';
import type { LineLook } from './hollow-outline';
import memory from './memory';
import type { Turtle } from './memory';
import { isInNote, keepNoteStep } from './note-steps';
import { showTurtle } from './sprites';
import { linesAlong, travelPieces } from './travel';
import type { TravelPiece } from './travel';
import { findTurtle, normalHeading, penOf } from './turtles';
import { wrapIntoRange } from './wrap-into-range';

/** How far one straight move goes, across and up, in stage units. */
export type Move = { dx: number; dy: number };

const HALF_TURN = 180;

function isSamePoint(first: StagePoint, second: StagePoint): boolean {
  return first.x === second.x && first.y === second.y;
}

function lookOf(ctx: BlockCtx, turtle: Turtle): LineLook {
  const outlineWidth = ctx.memory(memory).isHollow ? turtle.penSize : null;
  return { pen: penOf(turtle), outlineWidth };
}

function drawLines(ctx: BlockCtx, turtle: Turtle, pieces: readonly TravelPiece[]): void {
  const stage = ctx.service<StageService>('stage');
  const lines = linesAlong(pieces, 0, Infinity);
  for (const { points, pen } of linesWithPens(lines, lookOf(ctx, turtle))) {
    stage.draw(ctx.now(), { kind: 'line', points, pen, owner: turtle.stack });
  }
}

// A move that starts where the last one ended goes on the same part; after a pen-up move a new part starts.
function addFillCorner(fillParts: StagePoint[][], from: StagePoint, to: StagePoint): void {
  const part = fillParts.at(-1);
  const end = part?.at(-1);
  if (part !== undefined && end !== undefined && isSamePoint(end, from)) {
    part.push(to);
    return;
  }
  fillParts.push([from, to]);
}

/** Moves the turtle by each move in turn, turning `turned` degrees on the way. Its memory changes now; its lines are
 * booked at this thread's run time, or inside a note across the note's time. */
export function moveTurtle(
  ctx: BlockCtx,
  turtle: Turtle,
  moves: readonly Move[],
  turned = 0,
): void {
  const modes = ctx.memory(memory);
  const edges = ctx.service<StageService>('stage').edges();
  // Nothing wraps while a fill runs: a shape cut in pieces at the edges can't be filled.
  const isWrapping = modes.isWrapping && modes.fillParts === null;
  const pieces: TravelPiece[] = [];
  const travelModes = { isWrapping, isPenDown: turtle.isPenDown };
  for (const { dx, dy } of moves) {
    const from = { x: turtle.x, y: turtle.y };
    const to = { x: from.x + dx, y: from.y + dy };
    pieces.push(...travelPieces({ from, to }, edges, travelModes));
    if (turtle.isPenDown && modes.fillParts !== null) addFillCorner(modes.fillParts, from, to);
    const end = isWrapping ? wrapPoint(to, edges) : to;
    turtle.x = end.x;
    turtle.y = end.y;
  }
  if (isInNote(ctx)) {
    const { stack, x, y, heading } = turtle;
    const look = lookOf(ctx, turtle);
    keepNoteStep(ctx, { stack, pieces, look, end: { x, y }, heading, turned, drawingsAfter: [] });
    return;
  }
  drawLines(ctx, turtle, pieces);
  showTurtle(ctx, turtle);
}

/** Moves the turtle this many steps the way it faces; less than 0 goes backwards. */
export function moveForward(ctx: BlockCtx, steps: number): void {
  const turtle = findTurtle(ctx);
  const facing = (turtle.heading * Math.PI) / 180;
  moveTurtle(ctx, turtle, [{ dx: steps * Math.sin(facing), dy: steps * Math.cos(facing) }]);
}

// Inside a note the turtle's picture turns across the note's time, by `turned` degrees.
function turn(ctx: BlockCtx, degrees: number, turned: number): void {
  const turtle = findTurtle(ctx);
  turtle.heading = normalHeading(degrees);
  if (isInNote(ctx)) {
    const { stack, x, y, heading } = turtle;
    const look = lookOf(ctx, turtle);
    const step = { stack, pieces: [], look, end: { x, y }, heading, turned, drawingsAfter: [] };
    keepNoteStep(ctx, step);
    return;
  }
  showTurtle(ctx, turtle);
}

/** Turns the turtle to face this heading, in degrees clockwise from up. Inside a note it turns the short way round. */
export function turnTo(ctx: BlockCtx, degrees: number): void {
  const before = findTurtle(ctx).heading;
  turn(ctx, degrees, wrapIntoRange(degrees - before, -HALF_TURN, HALF_TURN));
}

/** Turns the turtle by this many degrees, clockwise when more than 0. Inside a note it turns all the way, so 360 spins once. */
export function turnBy(ctx: BlockCtx, degrees: number): void {
  turn(ctx, findTurtle(ctx).heading + degrees, degrees);
}
