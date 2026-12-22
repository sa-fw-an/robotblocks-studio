import type {
  StageDrawing,
  StageEndPicture,
  StageShownSprite,
} from '../../../plugins/stage/services';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../../../plugins/stage/stage-size';

/** A part of the stage, in stage units from its top left corner, with y going down as a canvas counts. */
export type StageBox = { left: number; top: number; width: number; height: number };

type Edges = { left: number; right: number; top: number; bottom: number };

// Room around the drawing, and the least of the stage a picture shows.
const MARGIN = 30;
const LEAST_WIDTH = 160;
// A single short line, like a turtle that took one step, says less than the tune.
const LEAST_DRAWN_SIZE = 40;
const LETTER_WIDTH = 0.6;

function aroundPoint({ x, y }: { x: number; y: number }, room: number): Edges {
  return { left: x - room, right: x + room, top: y + room, bottom: y - room };
}

function edgesOfDrawing(drawing: StageDrawing): Edges[] {
  if (drawing.kind === 'line') {
    return drawing.points.map((point) => aroundPoint(point, drawing.pen.size / 2));
  }
  if (drawing.kind === 'fill') return drawing.parts.flat().map((point) => aroundPoint(point, 0));
  if (drawing.kind === 'clear') return [];
  const { at, size, text } = drawing;
  const width = text.length * size * LETTER_WIDTH;
  return [{ left: at.x, right: at.x + width, top: at.y + size, bottom: at.y }];
}

// Turtles alone are not a drawing. Pictures an example puts on the stage are.
function edgesOfPictures(sprites: readonly StageShownSprite[]): Edges[] {
  const hasPictures = sprites.some(({ sprite }) => !sprite.image.startsWith('data:image/svg'));
  if (!hasPictures) return [];
  return sprites.map(({ sprite }) => aroundPoint(sprite.at, sprite.size / 2));
}

function joinEdges(edges: readonly Edges[]): Edges {
  return edges.reduce((all, one) => ({
    left: Math.min(all.left, one.left),
    right: Math.max(all.right, one.right),
    top: Math.max(all.top, one.top),
    bottom: Math.min(all.bottom, one.bottom),
  }));
}

function clamp(value: number, most: number): number {
  return Math.max(0, Math.min(most, value));
}

/** The part of the stage that holds the drawing, `shape` times as wide as it is tall. Undefined when there is hardly any drawing. */
export function findDrawnBox(picture: StageEndPicture, shape: number): StageBox | undefined {
  const edges = [...picture.drawings.flatMap(edgesOfDrawing), ...edgesOfPictures(picture.sprites)];
  if (edges.length === 0) return undefined;
  const all = joinEdges(edges);
  const left = clamp(all.left - picture.middle.x + STAGE_WIDTH / 2, STAGE_WIDTH);
  const right = clamp(all.right - picture.middle.x + STAGE_WIDTH / 2, STAGE_WIDTH);
  const top = clamp(picture.middle.y - all.top + STAGE_HEIGHT / 2, STAGE_HEIGHT);
  const bottom = clamp(picture.middle.y - all.bottom + STAGE_HEIGHT / 2, STAGE_HEIGHT);
  if (Math.max(right - left, bottom - top) < LEAST_DRAWN_SIZE) return undefined;
  const wanted = Math.max(right - left + 2 * MARGIN, (bottom - top + 2 * MARGIN) * shape);
  const width = Math.min(STAGE_WIDTH, Math.max(LEAST_WIDTH, wanted));
  const height = width / shape;
  return {
    left: clamp((left + right - width) / 2, STAGE_WIDTH - width),
    top: clamp((top + bottom - height) / 2, STAGE_HEIGHT - height),
    width,
    height,
  };
}
