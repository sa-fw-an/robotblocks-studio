import * as THREE from 'three';
import type { Font } from 'three/addons/loaders/FontLoader.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import type { BlockPair } from '../colors';
import {
  ICON_AT,
  LETTER_COLORS,
  LETTER_FALL_SECONDS,
  LETTER_GAP,
  LETTERS_AT,
  titleDoneAt,
} from '../film-times';
import { frontOutline } from './block-body';
import { easeOut, progress } from './easing';
import { ICON_SIZE, makeIcon, matte, updateIcon } from './title-icon';
import type { TitleIcon } from './title-icon';

// The two lines of the title, in title units: a big first line and a smaller second one under it. The icon
// stands to their left, as tall as both, from the top of the capitals to the second line's baseline.
const LINE_SIZES = [
  { size: 1, baseline: 0 },
  { size: 0.74, baseline: -1 },
];
const CAPITAL_TOP = 0.73;
const ICON_GAP = 0.35;
const FALL_HEIGHT = 0.9;
// Where the title's top left sits on screen, as parts of the view, and how tall one title unit is.
const TITLE_LEFT = 0.07;
const TITLE_TOP = 0.19;
const UNIT_OF_HEIGHT = 0.082;
const TITLE_DISTANCE = 30;

type Letter = {
  letter: THREE.Group;
  home: THREE.Vector3;
  size: number;
  advance: number;
  landAt: number;
};

/** The 3D title: the app icon beside the letters, which ride in front of the camera. */
export type Title = {
  group: THREE.Group;
  letters: Letter[];
  icon: TitleIcon;
  doneAt: number;
  // How wide the whole title is, icon and widest line, in title units.
  width: number;
};

// One letter: a block-like shape in a family colour with the blocks' darker outline round its front.
function makeLetter(font: Font, char: string, size: number, colors: BlockPair): THREE.Group {
  const depth = 0.3 * size;
  const bevel = 0.05 * size;
  const geometry = new TextGeometry(char, {
    font,
    size,
    depth,
    curveSegments: 6,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: 0.035 * size,
    bevelSegments: 3,
  });
  const side = new THREE.MeshStandardMaterial({ color: colors.stroke, roughness: 0.8 });
  const outline = frontOutline(font.generateShapes(char, size), 0.05 * size, colors.stroke, 6);
  outline.position.z = depth + bevel + 0.004;
  const letter = new THREE.Group();
  letter.add(new THREE.Mesh(geometry, [matte(colors.fill), side]), outline);
  return letter;
}

function makeLetters(font: Font, lines: readonly string[]): Letter[] {
  const letters: Letter[] = [];
  lines.forEach((text, line) => {
    const { size, baseline } = LINE_SIZES[line] ?? { size: 1, baseline: 0 };
    let x = ICON_SIZE + ICON_GAP;
    for (const char of text) {
      const index = letters.length;
      const colors = LETTER_COLORS[index % LETTER_COLORS.length] ?? { fill: '', stroke: '' };
      const advance = ((font.data.glyphs[char]?.ha ?? 0) * size) / font.data.resolution;
      const landAt = LETTERS_AT + index * LETTER_GAP + LETTER_FALL_SECONDS;
      letters.push({
        letter: makeLetter(font, char, size, colors),
        home: new THREE.Vector3(x, baseline, 0),
        size,
        advance,
        landAt,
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
  const icon = makeIcon();
  icon.icon.position.set(0, CAPITAL_TOP, 0);
  const group = new THREE.Group();
  group.add(icon.icon, ...letters.map((item) => item.letter));
  group.visible = false;
  return { group, letters, icon, doneAt: titleDoneAt(letters.length), width };
}

function updateLetter(item: Letter, seconds: number, index: number, doneAt: number): void {
  const fall = progress(seconds, item.landAt - LETTER_FALL_SECONDS, LETTER_FALL_SECONDS);
  const squash = Math.sin(Math.PI * progress(seconds, item.landAt, 0.18));
  // Once every letter is down, they float gently, each a little after the one before.
  const floatStrength = 0.025 * easeOut(progress(seconds, doneAt, 1));
  const float =
    seconds > doneAt ? Math.sin((seconds - doneAt) * 1.3 + index * 0.45) * floatStrength : 0;
  item.letter.visible = seconds >= item.landAt - LETTER_FALL_SECONDS;
  item.letter.position.set(
    item.home.x,
    item.home.y + FALL_HEIGHT * item.size * (1 - fall * fall) + float,
    0,
  );
  item.letter.scale.set(1 + 0.04 * squash, 1 - 0.08 * squash, 1);
}

/** How big one title unit is in a view `halfWidth` across and `halfHeight` up from its middle: a set part of
    the view's height, or smaller, so a title `width` units wide fits across a narrow view. */
export function titleUnit(width: number, halfWidth: number, halfHeight: number): number {
  const byHeight = UNIT_OF_HEIGHT * 2 * halfHeight;
  const byWidth = ((1 - 2 * TITLE_LEFT) * 2 * halfWidth) / width;
  return Math.min(byHeight, byWidth);
}

/** Places the title in front of the camera, at the same spot on screen whatever its shape, and moves its parts. */
export function updateTitle(title: Title, camera: THREE.PerspectiveCamera, seconds: number): void {
  title.group.visible = seconds >= ICON_AT;
  if (!title.group.visible) return;
  const halfHeight = TITLE_DISTANCE * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const halfWidth = halfHeight * camera.aspect;
  const unit = titleUnit(title.width, halfWidth, halfHeight);
  title.group.scale.setScalar(unit);
  const top = halfHeight - TITLE_TOP * 2 * halfHeight;
  title.group.position.set(
    -halfWidth + TITLE_LEFT * 2 * halfWidth,
    top - CAPITAL_TOP * unit,
    -TITLE_DISTANCE,
  );
  updateIcon(title.icon, seconds);
  title.letters.forEach((item, i) => {
    updateLetter(item, seconds, i, title.doneAt);
  });
}
