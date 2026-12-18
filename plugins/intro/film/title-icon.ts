import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { ICON } from '../colors';
import { ICON_AT, ICON_WHITE_AT, ICON_YELLOW_AT } from '../film-times';
import { easeOut, progress } from './easing';

// The app icon's three parts as paths in its 100 x 100 box, y down, from the app's icon file.
const SQUARE_PATH =
  'M22 0H78a22 22 0 0 1 22 22V78a22 22 0 0 1-22 22H22A22 22 0 0 1 0 78V22A22 22 0 0 1 22 0Z';
const WHITE_PATH =
  'M24 17H76a6 6 0 0 1 6 6v7a6 6 0 0 1-6 6H38a4 4 0 0 0-4 4v20a4 4 0 0 0 4 4H60a6 6 0 0 1 6 6v4a6 6 0 0 1-6 6H24a6 6 0 0 1-6-6V23a6 6 0 0 1 6-6Z';
const YELLOW_PATH =
  'M42.5 39.5H74.5a5 5 0 0 1 5 5V55.5a5 5 0 0 1-5 5H42.5a5 5 0 0 1-5-5V44.5a5 5 0 0 1 5-5Z';
const ICON_BOX = 100;
// As much of its own colour as the letters carry, so the icon keeps the app's purple against the low sun.
const ICON_GLOW = 0.5;
/** How tall the icon is, in title units. */
export const ICON_SIZE = 1.73;

/** The app icon in 3D: a purple rounded square, the white C-shaped block on it, and the yellow block it holds. */
export type TitleIcon = {
  icon: THREE.Group;
  square: THREE.Mesh;
  white: THREE.Mesh;
  yellow: THREE.Mesh;
};

/** A plain material that carries some of its own colour, because the title faces away from the low sun. */
export function matte(color: string, glow = 0.5): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.8,
    emissive: color,
    emissiveIntensity: glow,
  });
}

// One raised part of the icon, from its path.
function iconPart(path: string, depth: number, fill: string, edge: string): THREE.Mesh {
  const svg = new SVGLoader().parse(
    `<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`,
  );
  const shapes = svg.paths.flatMap((part) => SVGLoader.createShapes(part));
  const bevel = {
    bevelEnabled: true,
    bevelThickness: 1.2,
    bevelSize: 0.9,
    bevelSegments: 3,
    curveSegments: 10,
  };
  return new THREE.Mesh(new THREE.ExtrudeGeometry(shapes, { depth, ...bevel }), [
    matte(fill, ICON_GLOW),
    matte(edge, ICON_GLOW / 2),
  ]);
}

/** Builds the 3D app icon. */
export function makeIcon(): TitleIcon {
  const square = iconPart(SQUARE_PATH, 10, ICON.square, ICON.squareEdge);
  const white = iconPart(WHITE_PATH, 6, ICON.white, ICON.whiteEdge);
  const yellow = iconPart(YELLOW_PATH, 6, ICON.yellow, ICON.yellowEdge);
  white.position.z = 11;
  yellow.position.z = 11;
  const icon = new THREE.Group();
  icon.add(square, white, yellow);
  // The icon is drawn with y down; flip it upright and size it.
  const scale = ICON_SIZE / ICON_BOX;
  icon.scale.set(scale, -scale, scale);
  return { icon, square, white, yellow };
}

/** The icon snaps together: the square grows in, the white block drops onto it, the yellow one slides in. */
export function updateIcon(parts: TitleIcon, seconds: number): void {
  const appear = easeOut(progress(seconds, ICON_AT, 0.35));
  parts.icon.visible = seconds >= ICON_AT;
  parts.square.scale.setScalar(0.9 + 0.1 * appear);
  parts.square.position.set(5 * (1 - appear), 5 * (1 - appear), 0);
  const drop = progress(seconds, ICON_WHITE_AT - 0.25, 0.25);
  parts.white.visible = seconds >= ICON_WHITE_AT - 0.25;
  parts.white.position.y = -40 * (1 - drop * drop);
  const slide = easeOut(progress(seconds, ICON_YELLOW_AT - 0.22, 0.22));
  parts.yellow.visible = seconds >= ICON_YELLOW_AT - 0.22;
  parts.yellow.position.x = 70 * (1 - slide);
}
