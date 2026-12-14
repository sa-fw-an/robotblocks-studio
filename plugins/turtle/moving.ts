import type { BlockCtx } from '@rbs/plugin-api';
import type { StageEdges, StagePoint, StageService } from '../stage/services';
import { clipToEdges, wrapAcrossEdges, wrapPoint } from './edges';
import type { Segment } from './edges';
import { outlineOf } from './hollow-outline';
import memory from './memory';
import type { Turtle } from './memory';
import { showTurtle } from './sprites';
import { findTurtle, normalHeading, penOf } from './turtles';

/** How far one straight move goes, across and up, in stage units. */
export type Move = { dx: number; dy: number };

const HOLLOW_EDGE_SIZE = 1;

// Only the part on the stage is drawn; with wrap on, the line comes back on the other side.
function piecesOf(segment: Segment, edges: StageEdges, isWrapping: boolean): Segment[] {
  if (isWrapping) return wrapAcrossEdges(segment, edges);
  const clipped = clipToEdges(segment, edges);
  return clipped === undefined ? [] : [clipped];
}

function isSamePoint(first: StagePoint, second: StagePoint): boolean {
  return first.x === second.x && first.y === second.y;
}

// Pieces that meet become one line, so a forward or a whole arc is one booking.
function addPiece(lines: StagePoint[][], piece: Segment): void {
  const line = lines.at(-1);
  const end = line?.at(-1);
  if (line !== undefined && end !== undefined && isSamePoint(end, piece.from)) {
    line.push(piece.to);
    return;
  }
  lines.push([piece.from, piece.to]);
}

function drawLines(ctx: BlockCtx, turtle: Turtle, lines: StagePoint[][]): void {
  const stage = ctx.service<StageService>('stage');
  const isHollow = ctx.memory(memory).isHollow;
  for (const points of lines) {
    if (isHollow) {
      const pen = { ...penOf(turtle), size: HOLLOW_EDGE_SIZE };
      const outline = outlineOf(points, turtle.penSize);
      stage.draw(ctx.now(), { kind: 'line', points: outline, pen, owner: turtle.stack });
    } else {
      stage.draw(ctx.now(), { kind: 'line', points, pen: penOf(turtle), owner: turtle.stack });
    }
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

/** Moves the turtle by each move in turn. Its memory changes now; its lines are booked at this thread's run time. */
export function moveTurtle(ctx: BlockCtx, turtle: Turtle, moves: readonly Move[]): void {
  const modes = ctx.memory(memory);
  const edges = ctx.service<StageService>('stage').edges();
  // Nothing wraps while a fill runs: a shape cut in pieces at the edges can't be filled.
  const isWrapping = modes.isWrapping && modes.fillParts === null;
  const lines: StagePoint[][] = [];
  for (const { dx, dy } of moves) {
    const from = { x: turtle.x, y: turtle.y };
    const to = { x: from.x + dx, y: from.y + dy };
    if (turtle.isPenDown) {
      for (const piece of piecesOf({ from, to }, edges, isWrapping)) addPiece(lines, piece);
      if (modes.fillParts !== null) addFillCorner(modes.fillParts, from, to);
    }
    const end = isWrapping ? wrapPoint(to, edges) : to;
    turtle.x = end.x;
    turtle.y = end.y;
  }
  drawLines(ctx, turtle, lines);
  showTurtle(ctx, turtle);
}

/** Moves the turtle this many steps the way it faces; less than 0 goes backwards. */
export function moveForward(ctx: BlockCtx, steps: number): void {
  const turtle = findTurtle(ctx);
  const facing = (turtle.heading * Math.PI) / 180;
  moveTurtle(ctx, turtle, [{ dx: steps * Math.sin(facing), dy: steps * Math.cos(facing) }]);
}

/** Turns the turtle to face this heading, in degrees clockwise from up. */
export function turnTo(ctx: BlockCtx, degrees: number): void {
  const turtle = findTurtle(ctx);
  turtle.heading = normalHeading(degrees);
  showTurtle(ctx, turtle);
}
