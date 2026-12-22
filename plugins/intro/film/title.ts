import * as THREE from 'three';
import type { Font } from 'three/addons/loaders/FontLoader.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { TITLE } from '../colors';
import { LETTER_GAP, LETTER_RISE_SECONDS, LETTERS_AT } from '../film-times';
import { easeOut, progress } from './easing';

// The two lines of the title, in title units: a big first line and a smaller second one under it. The logo
// stands to their left, as tall as both, from the top of the capitals to the second line's baseline.
const LINE_SIZES = [
  { size: 1, baseline: 0 },
  { size: 0.74, baseline: -1 },
];
const CAPITAL_TOP = 0.73;
/** How tall the logo is beside the letters, in title units. */
export const LOGO_SIZE = 1.73;
const LOGO_GAP = 0.4;
const RISE_HEIGHT = 0.35;
// Where the title's top sits on screen, as a part of the view's height, the room it keeps at each side, and
// how tall one title unit is.
const TITLE_TOP = 0.17;
const TITLE_SIDE = 0.07;
const UNIT_OF_HEIGHT = 0.1;
const TITLE_DISTANCE = 30;

type Letter = {
  letter: THREE.Mesh<TextGeometry, THREE.MeshStandardMaterial[]>;
  home: THREE.Vector3;
  advance: number;
  at: number;
};

/** The 3D title: the letters, which ride in front of the camera with room for the logo at their left. */
export type Title = {
  group: THREE.Group;
  letters: Letter[];
  // How wide the whole title is, logo and widest line, in title units.
  width: number;
};

function letterMaterial(color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.45, transparent: true });
}

function makeLetter(font: Font, char: string, size: number): Letter['letter'] {
  const geometry = new TextGeometry(char, {
    font,
    size,
    depth: 0.16 * size,
    curveSegments: 10,
    bevelEnabled: true,
    bevelThickness: 0.03 * size,
    bevelSize: 0.014 * size,
    bevelSegments: 3,
  });
  return new THREE.Mesh(geometry, [letterMaterial(TITLE.fill), letterMaterial(TITLE.stroke)]);
}

function makeLetters(font: Font, lines: readonly string[]): Letter[] {
  const letters: Letter[] = [];
  lines.forEach((text, line) => {
    const { size, baseline } = LINE_SIZES[line] ?? { size: 1, baseline: 0 };
    let x = LOGO_SIZE + LOGO_GAP;
    for (const char of text) {
      const advance = ((font.data.glyphs[char]?.ha ?? 0) * size) / font.data.resolution;
      letters.push({
        letter: makeLetter(font, char, size),
        home: new THREE.Vector3(x, baseline, 0),
        advance,
        at: LETTERS_AT + letters.length * LETTER_GAP,
      });
      x += advance;
    }
  });
  return letters;
}

/** Loads the title's font, bundled with the plugin, and builds the title with its two `lines` of words. */
export async function makeTitle(lines: readonly string[]): Promise<Title> {
  const { default: fontData } = await import('three/examples/fonts/helvetiker_bold.typeface.json');
  const font = new FontLoader().parse(fontData);
  const letters = makeLetters(font, lines);
  const width = Math.max(...letters.map((item) => item.home.x + item.advance));
  const group = new THREE.Group();
  group.add(...letters.map((item) => item.letter));
  group.visible = false;
  return { group, letters, width };
}

// Each letter rises a little into its place as it fades in.
function updateLetter({ letter, home, at }: Letter, seconds: number): void {
  const shown = easeOut(progress(seconds, at, LETTER_RISE_SECONDS));
  letter.visible = shown > 0;
  letter.position.set(home.x, home.y - RISE_HEIGHT * (1 - shown), 0);
  for (const material of letter.material) material.opacity = shown;
}

/** How big one title unit is in a view `halfWidth` across and `halfHeight` up from its middle: a set part of
    the view's height, or smaller, so a title `width` units wide fits across a narrow view. */
export function titleUnit(width: number, halfWidth: number, halfHeight: number): number {
  const byHeight = UNIT_OF_HEIGHT * 2 * halfHeight;
  const byWidth = ((1 - 2 * TITLE_SIDE) * 2 * halfWidth) / width;
  return Math.min(byHeight, byWidth);
}

/** Where a title `width` units wide sits in front of the camera, in the middle of the screen, and how big one
    of its units is there. */
export function titlePlace(
  width: number,
  camera: THREE.PerspectiveCamera,
): { corner: THREE.Vector3; unit: number } {
  const halfHeight = TITLE_DISTANCE * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const unit = titleUnit(width, halfHeight * camera.aspect, halfHeight);
  const top = halfHeight - TITLE_TOP * 2 * halfHeight;
  return { corner: new THREE.Vector3((-width * unit) / 2, top, -TITLE_DISTANCE), unit };
}

/** Places the title in front of the camera and brings its letters in. */
export function updateTitle(title: Title, camera: THREE.PerspectiveCamera, seconds: number): void {
  title.group.visible = seconds >= LETTERS_AT;
  if (!title.group.visible) return;
  const { corner, unit } = titlePlace(title.width, camera);
  title.group.scale.setScalar(unit);
  title.group.position.set(corner.x, corner.y - CAPITAL_TOP * unit, corner.z);
  for (const letter of title.letters) updateLetter(letter, seconds);
}
