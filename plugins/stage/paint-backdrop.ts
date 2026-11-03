import { colorToCss } from './color-model';
import { AXIS_COLOR, GRID_LINE_COLOR } from './colors';
import { DEGREES_TO_RADIANS, setStageUnits } from './paint-drawing';
import type { StageContext, StageFrame } from './paint-drawing';
import type { StageColor, StageEdges } from './services';
import { paintRowGrid } from './paint-row-grid';
import type { StageGrid } from './stage-picture';
import { edgesAround } from './stage-size';

// Grid sizes are in stage units, so the grid scales with the drawing.
const GRID_STEP = 50;
const SPOKE_DEGREES = 30;
const FULL_TURN_DEGREES = 360;
const GRID_LINE_WIDTH = 2;
const AXIS_LINE_WIDTH = 4;

function line(context: StageContext, from: [number, number], to: [number, number]): void {
  context.moveTo(from[0], from[1]);
  context.lineTo(to[0], to[1]);
}

function strokeLines(context: StageContext, color: StageColor, width: number): void {
  context.strokeStyle = colorToCss(color);
  context.lineWidth = width;
  context.stroke();
}

// The first grid line at or after `from`, so lines sit on whole steps from the origin.
function firstStep(from: number): number {
  return Math.ceil(from / GRID_STEP) * GRID_STEP;
}

function paintCartesian(context: StageContext, edges: StageEdges): void {
  context.beginPath();
  for (let x = firstStep(edges.left); x <= edges.right; x += GRID_STEP) {
    line(context, [x, edges.bottom], [x, edges.top]);
  }
  for (let y = firstStep(edges.bottom); y <= edges.top; y += GRID_STEP) {
    line(context, [edges.left, y], [edges.right, y]);
  }
  strokeLines(context, GRID_LINE_COLOR, GRID_LINE_WIDTH);
  context.beginPath();
  line(context, [0, edges.bottom], [0, edges.top]);
  line(context, [edges.left, 0], [edges.right, 0]);
  strokeLines(context, AXIS_COLOR, AXIS_LINE_WIDTH);
}

function farthestCorner(edges: StageEdges): number {
  const across = Math.max(Math.abs(edges.left), Math.abs(edges.right));
  const upDown = Math.max(Math.abs(edges.top), Math.abs(edges.bottom));
  return Math.hypot(across, upDown);
}

function paintPolar(context: StageContext, edges: StageEdges): void {
  const reach = farthestCorner(edges);
  context.beginPath();
  for (let radius = GRID_STEP; radius <= reach; radius += GRID_STEP) {
    context.moveTo(radius, 0);
    context.arc(0, 0, radius, 0, 2 * Math.PI);
  }
  strokeLines(context, GRID_LINE_COLOR, GRID_LINE_WIDTH);
  context.beginPath();
  for (let degrees = 0; degrees < FULL_TURN_DEGREES; degrees += SPOKE_DEGREES) {
    const radians = degrees * DEGREES_TO_RADIANS;
    line(context, [0, 0], [reach * Math.sin(radians), reach * Math.cos(radians)]);
  }
  strokeLines(context, AXIS_COLOR, GRID_LINE_WIDTH);
}

/** Paints the whole canvas in the background colour, then the grid, ready for the drawing on top. */
export function paintBackdrop(frame: StageFrame, background: StageColor, grid: StageGrid): void {
  const context = frame.context;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = 1;
  context.fillStyle = colorToCss(background);
  context.fillRect(0, 0, frame.width, frame.height);
  setStageUnits(frame);
  const edges = edgesAround(frame.middle);
  if (typeof grid === 'object') {
    paintRowGrid(context, edges, grid);
    return;
  }
  // Both together is the "Cartesian/Polar" grid.
  if (grid === 'polar' || grid === 'cartesian-polar') paintPolar(context, edges);
  if (grid === 'cartesian' || grid === 'cartesian-polar') paintCartesian(context, edges);
}
