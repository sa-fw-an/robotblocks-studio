import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { BLOCK_FONT_SIZE, MIN_BODY_WIDTH, ROW_HEIGHT, TEXT_PADDING } from '@rbs/plugin-api';
import { BLOCK_WORDS } from '../colors';
import type { BlockPair } from '../colors';
import { canvasPen, makeCanvas } from './painted-texture';

// The app's block outline stroke, and how deep a block is in the 3D world, in block units.
const STROKE_WIDTH = 2;
/** How deep a block is, in block units, and the small rounded edge round its front. */
export const BLOCK_DEPTH = 8;
const BEVEL = 0.8;
const OUTLINE_POINTS = 8;
// How many canvas pixels the words get per block unit, so they stay sharp up close.
const LABEL_PIXELS = 8;
const BLOCK_FONT = `${BLOCK_FONT_SIZE}px sans-serif`;
const FRONT = BLOCK_DEPTH + BEVEL;

function shapesOf(outline: string): THREE.Shape[] {
  const svg = new SVGLoader().parse(
    `<svg xmlns="http://www.w3.org/2000/svg"><path d="${outline}"/></svg>`,
  );
  return svg.paths.flatMap((path) => SVGLoader.createShapes(path));
}

// One geometry from many, keeping only their points; the normals are worked out again.
function mergePositions(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions = geometries.flatMap((geometry) =>
    Array.from(geometry.getAttribute('position').array),
  );
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.computeVertexNormals();
  return merged;
}

/** The dark band round the front of some shapes, like a block's outline. */
export function frontOutline(
  shapes: THREE.Shape[],
  width: number,
  color: string,
  pointsPerCurve: number,
) {
  const style = SVGLoader.getStrokeStyle(width, color, 'round', 'round');
  const lines = shapes
    .flatMap((shape): THREE.Path[] => [shape, ...shape.holes])
    .map((path) => {
      const points = path.getPoints(pointsPerCurve);
      const first = points[0] ?? new THREE.Vector2();
      return SVGLoader.pointsToStroke([...points, first], style);
    });
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(mergePositions(lines), material);
}

/** A block body from the app's outline path: a shallow slab with a small bevel, and the darker outline round its
    front. A little of its own colour as glow keeps the flat app colour readable in the dusk light. */
export function blockBody(outline: string, colors: BlockPair): THREE.Group {
  const shapes = shapesOf(outline);
  const fill = new THREE.MeshStandardMaterial({
    color: colors.fill,
    roughness: 0.82,
    emissive: colors.fill,
    emissiveIntensity: 0.22,
  });
  const side = new THREE.MeshStandardMaterial({ color: colors.stroke, roughness: 0.8 });
  const slab = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shapes, {
      depth: BLOCK_DEPTH,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: BEVEL * 0.6,
      bevelSegments: 2,
      curveSegments: 8,
    }),
    [fill, side],
  );
  slab.castShadow = true;
  slab.receiveShadow = true;
  const outlineMesh = frontOutline(shapes, STROKE_WIDTH, colors.stroke, OUTLINE_POINTS);
  outlineMesh.position.z = FRONT + 0.05;
  const body = new THREE.Group();
  body.add(slab, outlineMesh);
  return body;
}

/** How wide a block is for its words, like the app: the words plus padding, never narrower than its minimum. */
export function bodyWidth(label: string): number {
  const pen = canvasPen(makeCanvas(1, 1));
  pen.font = BLOCK_FONT;
  return Math.ceil(Math.max(MIN_BODY_WIDTH, pen.measureText(label).width + 2 * TEXT_PADDING));
}

/** The words on a block, painted like the app paints them, on a plane just in front of the block's row at `top`. */
export function labelPlane(text: string, width: number, top: number): THREE.Mesh {
  const canvas = makeCanvas(width * LABEL_PIXELS, ROW_HEIGHT * LABEL_PIXELS);
  const pen = canvasPen(canvas);
  pen.fillStyle = BLOCK_WORDS;
  pen.font = `${BLOCK_FONT_SIZE * LABEL_PIXELS}px sans-serif`;
  pen.textBaseline = 'middle';
  pen.fillText(text, TEXT_PADDING * LABEL_PIXELS, (ROW_HEIGHT / 2) * LABEL_PIXELS);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({
    map,
    transparent: true,
    roughness: 0.82,
    depthWrite: false,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, ROW_HEIGHT), material);
  plane.position.set(width / 2, top + ROW_HEIGHT / 2, FRONT + 0.1);
  // The stack is drawn with y pointing down, like the app; flip the words back upright.
  plane.scale.y = -1;
  return plane;
}
