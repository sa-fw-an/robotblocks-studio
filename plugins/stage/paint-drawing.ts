import { colorToCss } from './color-model';
import type { StageDrawing, StagePen, StagePoint } from './services';
import { STAGE_HEIGHT, STAGE_WIDTH } from './stage-size';

const FULL_TRANSLUCENCY = 100;
/** Multiplies degrees, like a heading, into the radians a canvas turns by. */
export const DEGREES_TO_RADIANS = Math.PI / 180;

/** The parts of a canvas's 2D context the stage uses, so a test can hand in a fake. */
export type StageContext = Pick<
  CanvasRenderingContext2D,
  | 'setTransform'
  | 'clearRect'
  | 'fillRect'
  | 'beginPath'
  | 'moveTo'
  | 'lineTo'
  | 'arc'
  | 'closePath'
  | 'stroke'
  | 'fill'
  | 'save'
  | 'restore'
  | 'translate'
  | 'scale'
  | 'rotate'
  | 'fillText'
  | 'drawImage'
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineCap'
  | 'lineJoin'
  | 'globalAlpha'
  | 'globalCompositeOperation'
  | 'font'
  | 'textAlign'
  | 'direction'
>;

/** One canvas to paint on: its context, its size in device pixels, and the stage point in its middle. */
export type StageFrame = {
  context: StageContext;
  width: number;
  height: number;
  middle: StagePoint;
};

/** How many device pixels one stage unit is. The card keeps the stage's shape, so both sides agree. */
function pixelsPerUnit(frame: StageFrame): number {
  return Math.min(frame.width / STAGE_WIDTH, frame.height / STAGE_HEIGHT);
}

// Stage units with y going up, so everything after this is drawn in stage units.
/** Sets the context so that drawing at a stage point lands on the right pixel. */
export function setStageUnits(frame: StageFrame): void {
  const scale = pixelsPerUnit(frame);
  const left = frame.width / 2 - frame.middle.x * scale;
  const top = frame.height / 2 + frame.middle.y * scale;
  frame.context.setTransform(scale, 0, 0, -scale, left, top);
}

function opacity(translucency: number): number {
  return 1 - translucency / FULL_TRANSLUCENCY;
}

function tracePoints(context: StageContext, points: readonly StagePoint[]): void {
  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  });
}

// All parts are one path, so where they overlap the colour is laid down once.
function traceParts(context: StageContext, parts: readonly (readonly StagePoint[])[]): void {
  context.beginPath();
  for (const part of parts) {
    part.forEach((point, index) => {
      if (index === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    });
    context.closePath();
  }
}

function usePen(context: StageContext, pen: StagePen): void {
  context.globalAlpha = opacity(pen.translucency);
  const color = colorToCss(pen.color);
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = pen.size;
  context.lineCap = 'round';
  context.lineJoin = 'round';
}

type TextDrawing = Extract<StageDrawing, { kind: 'text' }>;

// Text must not be upside down, so it flips y back for itself; it turns clockwise like a heading.
function paintText(context: StageContext, drawing: TextDrawing): void {
  usePen(context, drawing.pen);
  context.font = `${drawing.size}px ${drawing.font}`;
  context.save();
  context.translate(drawing.at.x, drawing.at.y);
  context.scale(1, -1);
  context.rotate(drawing.heading * DEGREES_TO_RADIANS);
  context.fillText(drawing.text, 0, 0);
  context.restore();
}

/** Paints one drawing. The context must already use stage units. */
export function paintDrawing(context: StageContext, drawing: StageDrawing): void {
  switch (drawing.kind) {
    case 'line':
      usePen(context, drawing.pen);
      tracePoints(context, drawing.points);
      context.stroke();
      return;
    case 'fill':
      context.globalAlpha = opacity(drawing.translucency);
      context.fillStyle = colorToCss(drawing.color);
      traceParts(context, drawing.parts);
      context.fill();
      return;
    case 'text':
      paintText(context, drawing);
      return;
    case 'clear':
      return;
  }
}
