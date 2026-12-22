import * as THREE from 'three';
import { ICON } from '../colors';
import type { BlockPair } from '../colors';
import { shapesOf } from './outline-shapes';

// The app icon's parts as paths in its 100 x 100 box, y down. A test checks they match the app's icon file.
export const SQUARE_PATH =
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
/** The size of the box the logo is drawn in. */
export const LOGO_BOX = 100;
// As much of its own colour as each part carries, so the logo keeps its colours in any light.
const GLOW = 0.35;

/** The app's logo in 3D, its parts in the order the turtle draws them. */
export type Logo = {
  logo: THREE.Group;
  square: THREE.Mesh;
  start: THREE.Mesh;
  play: THREE.Group;
  note: THREE.Mesh;
};

// A smooth, matt surface, like a good toy block.
function matt(color: string, glow: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.6,
    emissive: color,
    emissiveIntensity: glow,
  });
}

// One raised part of the logo, from its path, `gap` smaller all round.
function logoPart(path: string, depth: number, colors: BlockPair, gap = 0): THREE.Mesh {
  const bevel = {
    bevelEnabled: true,
    bevelThickness: 1.2,
    bevelSize: 0.9,
    bevelOffset: -0.9 - gap,
    bevelSegments: 4,
    curveSegments: 14,
  };
  const geometry = new THREE.ExtrudeGeometry(shapesOf(path), { depth, ...bevel });
  const part = new THREE.Mesh(geometry, [matt(colors.fill, GLOW), matt(colors.stroke, GLOW / 2)]);
  part.castShadow = true;
  return part;
}

/** Builds the logo in its own 100 x 100 box, its top left corner at 0, y down. */
export function makeLogo(): Logo {
  const square = logoPart(SQUARE_PATH, 10, ICON.square);
  const start = logoPart(START_PATH, 6, ICON.start, BLOCK_GAP / 2);
  const playBlock = logoPart(PLAY_BLOCK_PATH, 6, ICON.play, BLOCK_GAP);
  const playSign = logoPart(PLAY_SIGN_PATH, 1, ICON.white);
  const note = logoPart(NOTE_PATH, 4, ICON.white);
  start.position.z = 11;
  playBlock.position.z = 11;
  playSign.position.z = 18;
  note.position.z = 20;
  const play = new THREE.Group();
  play.add(playBlock, playSign);
  const logo = new THREE.Group();
  logo.add(square, start, play, note);
  return { logo, square, start, play, note };
}
