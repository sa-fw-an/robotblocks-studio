import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { ICON } from '../colors';
import type { BlockPair } from '../colors';
import { ICON_AT, ICON_PLAY_AT, ICON_START_AT } from '../film-times';
import { easeOut, progress } from './easing';

// The app icon's parts as paths in its 100 x 100 box, y down. A test checks they match the app's icon file.
const SQUARE_PATH =
  'M22 0H78a22 22 0 0 1 22 22V78a22 22 0 0 1-22 22H22A22 22 0 0 1 0 78V22A22 22 0 0 1 22 0Z';
export const START_PATH =
  'M17.25 29.09A4.01 4.01 0 0 1 21.26 25.08H25.94L31.63 17.72L37.31 25.08H66.74A4.01 4.01 0 0 1 70.75 29.09V42.47A4.01 4.01 0 0 1 66.74 46.48H46.68V49.82H35.3V46.48H31.96A5.35 5.35 0 0 0 26.61 51.83V62.53A5.35 5.35 0 0 0 31.96 67.88H35.3V71.23H46.68V67.88H52.03A4.01 4.01 0 0 1 56.04 71.9V77.92A4.01 4.01 0 0 1 52.03 81.93H37.31L31.63 87.28L25.94 81.93H21.26A4.01 4.01 0 0 1 17.25 77.92Z';
export const PLAY_BLOCK_PATH =
  'M26.61 50.49A4.01 4.01 0 0 1 30.62 46.48H35.3V49.82H46.68V46.48H66.74A4.01 4.01 0 0 1 70.75 50.49V63.87A4.01 4.01 0 0 1 66.74 67.88H46.68V71.23H35.3V67.88H30.62A4.01 4.01 0 0 1 26.61 63.87Z';
export const PLAY_SIGN_PATH = 'M47.34 53.17V63.2L56.04 58.19Z';
export const NOTE_PATH =
  'M69.63 15.48a1.72 1.72 0 0 1 1.38 -1.69L84.23 11.11A1.72 1.72 0 0 1 86.3 12.8V29.63a4.6 4.02 0 1 1 -3.45 -3.91V18.7L73.08 20.65V32.5a4.6 4.02 0 1 1 -3.45 -3.91Z';
// How much smaller each block is drawn all round, so the purple shows between the two.
const BLOCK_GAP = 1;
const ICON_BOX = 100;
// As much of its own colour as the letters carry, so the icon keeps the app's purple against the low sun.
const ICON_GLOW = 0.5;
/** How tall the icon is, in title units. */
export const ICON_SIZE = 1.73;

/** The app icon in 3D: a purple rounded square, a Start block on it, the block with a Play sign that snaps into
    the Start block, and a music note over its corner. */
export type TitleIcon = {
  icon: THREE.Group;
  square: THREE.Mesh;
  start: THREE.Mesh;
  play: THREE.Group;
  note: THREE.Mesh;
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

// One raised part of the icon, from its path, `gap` smaller all round.
function iconPart(path: string, depth: number, colors: BlockPair, gap = 0): THREE.Mesh {
  const svg = new SVGLoader().parse(
    `<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`,
  );
  const shapes = svg.paths.flatMap((part) => SVGLoader.createShapes(part));
  const bevel = {
    bevelEnabled: true,
    bevelThickness: 1.2,
    bevelSize: 0.9,
    bevelOffset: -0.9 - gap,
    bevelSegments: 3,
    curveSegments: 10,
  };
  return new THREE.Mesh(new THREE.ExtrudeGeometry(shapes, { depth, ...bevel }), [
    matte(colors.fill, ICON_GLOW),
    matte(colors.stroke, ICON_GLOW / 2),
  ]);
}

/** Builds the 3D app icon. */
export function makeIcon(): TitleIcon {
  const square = iconPart(SQUARE_PATH, 10, ICON.square);
  const start = iconPart(START_PATH, 6, ICON.start, BLOCK_GAP / 2);
  const playBlock = iconPart(PLAY_BLOCK_PATH, 6, ICON.play, BLOCK_GAP);
  const playSign = iconPart(PLAY_SIGN_PATH, 1, ICON.white);
  const note = iconPart(NOTE_PATH, 4, ICON.white);
  start.position.z = 11;
  playBlock.position.z = 11;
  playSign.position.z = 18;
  note.position.z = 20;
  const play = new THREE.Group();
  play.add(playBlock, playSign);
  const icon = new THREE.Group();
  icon.add(square, start, play, note);
  // The icon is drawn with y down; flip it upright and size it.
  const scale = ICON_SIZE / ICON_BOX;
  icon.scale.set(scale, -scale, scale);
  return { icon, square, start, play, note };
}

/** The icon snaps together: the square grows in, the Start block drops onto it, the Play block slides into its
    mouth, and the note comes down last. */
export function updateIcon(parts: TitleIcon, seconds: number): void {
  const appear = easeOut(progress(seconds, ICON_AT, 0.35));
  parts.icon.visible = seconds >= ICON_AT;
  parts.square.scale.setScalar(0.9 + 0.1 * appear);
  parts.square.position.set(5 * (1 - appear), 5 * (1 - appear), 0);
  const drop = progress(seconds, ICON_START_AT - 0.25, 0.25);
  parts.start.visible = seconds >= ICON_START_AT - 0.25;
  parts.start.position.y = -40 * (1 - drop * drop);
  const slide = easeOut(progress(seconds, ICON_PLAY_AT - 0.22, 0.22));
  parts.play.visible = seconds >= ICON_PLAY_AT - 0.22;
  parts.play.position.x = 70 * (1 - slide);
  const land = easeOut(progress(seconds, ICON_PLAY_AT, 0.25));
  parts.note.visible = seconds >= ICON_PLAY_AT;
  parts.note.position.y = -20 * (1 - land);
}
