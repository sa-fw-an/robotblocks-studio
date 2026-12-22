import * as THREE from 'three';
import { ICON } from '../colors';
import { clamp01 } from './easing';
import {
  LOGO_BOX,
  NOTE_PATH,
  PLAY_BLOCK_PATH,
  PLAY_SIGN_PATH,
  SQUARE_PATH,
  START_PATH,
} from './logo-shape';
import { shapesOf } from './outline-shapes';

const LINE_RADIUS = 0.13;
const LINE_SIDES = 8;
const POINT_GAP = 0.25;
// The two blocks touch, so each one's line runs this far inside its edge, in the logo's units, to leave a gap.
const BLOCK_INSET = 1.4;

/** Where the big drawing hangs in the sky: its lowest, leftmost corner, and how wide and tall it is. */
const DRAWING = { x: 10, y: 8, z: -4, size: 12.6 };
export const DRAWING_CORNER = new THREE.Vector3(DRAWING.x, DRAWING.y, DRAWING.z);
export const DRAWING_CENTER = new THREE.Vector3(
  DRAWING.x + DRAWING.size / 2,
  DRAWING.y + DRAWING.size / 2,
  DRAWING.z,
);
/** How big one unit of the logo's box is in the drawing. */
export const DRAWING_SCALE = DRAWING.size / LOGO_BOX;

/** One line of the drawing, drawn without lifting the pen, and the part of the logo it becomes. */
type Outline = {
  part: 'square' | 'start' | 'play' | 'note';
  color: string;
  points: THREE.Vector3[];
};

type OutlineSource = Pick<Outline, 'part' | 'color'> & { path: string; inset: number };
const OUTLINE_SOURCES: readonly OutlineSource[] = [
  { part: 'square', color: ICON.square.fill, path: SQUARE_PATH, inset: 0 },
  { part: 'start', color: ICON.start.fill, path: START_PATH, inset: BLOCK_INSET },
  { part: 'play', color: ICON.play.fill, path: PLAY_BLOCK_PATH, inset: BLOCK_INSET },
  { part: 'play', color: ICON.white.fill, path: PLAY_SIGN_PATH, inset: 0 },
  { part: 'note', color: ICON.white.fill, path: NOTE_PATH, inset: 0 },
];

// A spot of the logo's box, y down, in the sky.
const inSky = ({ x, y }: THREE.Vector2): THREE.Vector3 =>
  new THREE.Vector3(
    DRAWING.x + x * DRAWING_SCALE,
    DRAWING.y + DRAWING.size - y * DRAWING_SCALE,
    DRAWING.z,
  );

// A closed outline moved inward by `inset`: every point goes sideways from the line through its neighbours.
function moveInward(loop: THREE.Vector2[], inset: number): THREE.Vector2[] {
  const inward = THREE.ShapeUtils.isClockWise(loop) ? -inset : inset;
  return loop.map((point, i) => {
    const before = loop[(i + loop.length - 1) % loop.length] ?? point;
    const after = loop[(i + 1) % loop.length] ?? point;
    const along = after.clone().sub(before).normalize();
    return new THREE.Vector2(point.x - along.y * inward, point.y + along.x * inward);
  });
}

// The outline of a path as close, evenly spaced points, starting and ending at the one nearest the pen.
function outlinePoints(path: string, inset: number, pen: THREE.Vector3): THREE.Vector3[] {
  const [shape] = shapesOf(path);
  if (shape === undefined) return [];
  const count = Math.ceil((shape.getLength() * DRAWING_SCALE) / POINT_GAP);
  const loop = moveInward(shape.getSpacedPoints(count).slice(0, -1), inset).map(inSky);
  const distances = loop.map((point) => point.distanceTo(pen));
  const first = distances.indexOf(Math.min(...distances));
  return [...loop.slice(first), ...loop.slice(0, first + 1)];
}

/** The logo's lines in the order the turtle draws them, each starting near where the last one ended. */
export function listOutlines(pen: THREE.Vector3): Outline[] {
  let from = pen;
  return OUTLINE_SOURCES.map(({ part, color, path, inset }) => {
    const points = outlinePoints(path, inset, from);
    from = points[points.length - 1] ?? from;
    return { part, color, points };
  });
}

/** One line in the sky: which part it becomes, and where on the turtle's walk it begins and ends, 0 to 1. */
export type SkyLine = {
  line: THREE.Mesh<THREE.TubeGeometry, THREE.MeshStandardMaterial>;
  part: Outline['part'];
  from: number;
  to: number;
};

/** Makes the glossy line for one outline. */
export function makeSkyLine(outline: Outline, from: number, to: number): SkyLine {
  const curve = new THREE.CatmullRomCurve3(outline.points, false, 'catmullrom', 0.12);
  const geometry = new THREE.TubeGeometry(
    curve,
    outline.points.length * 2,
    LINE_RADIUS,
    LINE_SIDES,
    false,
  );
  // Some of its own colour, so the drawing reads at night as well as at dawn.
  const material = new THREE.MeshStandardMaterial({
    color: outline.color,
    roughness: 0.4,
    emissive: outline.color,
    emissiveIntensity: 0.75,
    transparent: true,
  });
  return { line: new THREE.Mesh(geometry, material), part: outline.part, from, to };
}

/** Shows a line as far as the turtle has drawn it, `along` its walk. */
export function showSkyLine({ line, from, to }: SkyLine, along: number): void {
  const drawn = clamp01((along - from) / (to - from));
  const { tubularSegments } = line.geometry.parameters;
  line.geometry.setDrawRange(0, Math.floor(drawn * tubularSegments) * LINE_SIDES * 6);
}
