import type * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

/** The flat shapes inside an outline path, like a block's, with y pointing down. */
export function shapesOf(outline: string): THREE.Shape[] {
  const svg = new SVGLoader().parse(
    `<svg xmlns="http://www.w3.org/2000/svg"><path d="${outline}"/></svg>`,
  );
  return svg.paths.flatMap((path) => SVGLoader.createShapes(path));
}
