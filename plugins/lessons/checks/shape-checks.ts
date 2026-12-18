import type { BlockId, Project } from '@rbs/plugin-api';
import { repeatPasses } from './action-calls';
import { mouthChain, numberIn, stackTopsNamed, treeFrom } from './project-walk';

// A polygon closes whichever way the turtle turns, so both turn blocks count.
const TURN_BLOCKS = ['turtle.right', 'turtle.left'];
// A learner types a whole number, so the turn only has to land near 360 over the sides.
const TURN_TOLERANCE_DEGREES = 1;
const FULL_TURN_DEGREES = 360;
// The triangle, square and pentagon the shapes lesson asks for.
const LESSON_SIDES = [3, 4, 5];

// The sides of the polygon a repeat draws, when its mouth moves forward and turns by 360 over the passes.
function polygonSides(project: Project, repeatId: BlockId): number | undefined {
  const body = mouthChain(project, repeatId, 'do');
  const names = body.map((id) => project.blocks[id]?.name ?? '');
  const turnId = body.find((id) => TURN_BLOCKS.includes(project.blocks[id]?.name ?? ''));
  if (!names.includes('turtle.forward') || turnId === undefined) return undefined;
  const sides = repeatPasses(project, repeatId);
  const turn = numberIn(project, project.blocks[turnId]?.slots?.degrees);
  if (sides === 0 || turn === undefined) return undefined;
  return Math.abs(FULL_TURN_DEGREES / sides - turn) <= TURN_TOLERANCE_DEGREES ? sides : undefined;
}

// Every polygon any Start stack draws, by its number of sides.
function drawnPolygons(project: Project): Set<number> {
  const sides = new Set<number>();
  for (const startId of stackTopsNamed(project, 'logic.start')) {
    for (const id of treeFrom(project, startId)) {
      if (project.blocks[id]?.name !== 'logic.repeat') continue;
      const polygon = polygonSides(project, id);
      if (polygon !== undefined) sides.add(polygon);
    }
  }
  return sides;
}

/** True when Start stacks draw a triangle, a square and a pentagon. */
export function isShapeSetDone(project: Project): boolean {
  const sides = drawnPolygons(project);
  return LESSON_SIDES.every((count) => sides.has(count));
}

/** True when a Start stack draws a polygon the lesson didn't ask for. */
export function hasExtraPolygon(project: Project): boolean {
  return [...drawnPolygons(project)].some((count) => !LESSON_SIDES.includes(count));
}
