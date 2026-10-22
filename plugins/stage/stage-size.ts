import type { StageEdges, StagePoint } from './services';

// Stage units, not pixels: the drawing scales with the card and never moves (11 §5.2, §9).
export const STAGE_WIDTH = 1200;
export const STAGE_HEIGHT = 900;

/** The edges of the part of the stage you see when this stage point is in the middle. */
export function edgesAround(middle: StagePoint): StageEdges {
  return {
    left: middle.x - STAGE_WIDTH / 2,
    right: middle.x + STAGE_WIDTH / 2,
    top: middle.y + STAGE_HEIGHT / 2,
    bottom: middle.y - STAGE_HEIGHT / 2,
  };
}
