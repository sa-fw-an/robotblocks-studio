import type { ReactNode } from 'react';

// How many block colours `planet-covers.css` has.
const COLOR_COUNT = 6;
// The drawing is 160 by 120 units, and the blocks stand in the middle of it.
const WIDTH = 160;
const START_Y = 24;
const ROW_HEIGHT = 18;
// How far the blocks in the mouth stand in from the outer block's edge.
const MOUTH_INSET = 10;
const SHORTEST_BLOCK = 42;
const LENGTH_STEPS = 5;
const LENGTH_STEP = 8;

/** One small block on a cover: which colour, and how long. */
type CoverBlock = { color: number; length: number };

// The same name always gives the same number, so a project keeps its cover on every screen and computer.
function numberFrom(name: string): number {
  let sum = 0;
  for (const letter of name) sum = (sum * 31 + (letter.codePointAt(0) ?? 0)) % 1_000_003;
  return sum;
}

/** The three blocks of a project's cover, from its name: neighbours never share a colour. */
export function coverBlocks(name: string): CoverBlock[] {
  const seed = numberFrom(name);
  const step = 1 + (Math.floor(seed / COLOR_COUNT) % 2);
  return [0, 1, 2].map((place) => ({
    color: (seed + place * step) % COLOR_COUNT,
    length: SHORTEST_BLOCK + (Math.floor(seed / 7 ** (place + 1)) % LENGTH_STEPS) * LENGTH_STEP,
  }));
}

// The notch in a block's top edge, and the tab on a bottom edge that fits it, drawn back toward the start.
const NOTCH = 'h2 l2 3 h4 l2 -3';
const TAB = 'l-2 3 h-4 l-2 -3 h-2';
const NOTCH_LENGTH = 10;

function blockPath(x: number, y: number, length: number): string {
  const rest = length - NOTCH_LENGTH;
  return `M${x} ${y} ${NOTCH} h${rest} v${ROW_HEIGHT} h${-rest} ${TAB} z`;
}

// A block that holds two rows of others in its mouth.
function mouthPath(x: number, length: number): string {
  const rest = length - NOTCH_LENGTH;
  const mouth = `h${MOUTH_INSET - rest} ${TAB} v${ROW_HEIGHT * 2} h${length - MOUTH_INSET}`;
  return `M${x} ${START_Y} ${NOTCH} h${rest} v${ROW_HEIGHT} ${mouth} v${ROW_HEIGHT} h${-rest} ${TAB} z`;
}

/** A cover for a project with no picture: a few blocks, whose colours and lengths come from its name. */
export function ProjectCover({ name }: { name: string }): ReactNode {
  const [outer, first, second] = coverBlocks(name);
  if (outer === undefined || first === undefined || second === undefined) return null;
  const outerLength = outer.length + MOUTH_INSET;
  const longest = Math.max(outerLength, first.length + MOUTH_INSET, second.length + MOUTH_INSET);
  const x = (WIDTH - longest) / 2;
  const mouthX = x + MOUTH_INSET;
  const firstY = START_Y + ROW_HEIGHT;
  // From the bottom up, so each block's tab shows over the block under it.
  return (
    <svg className="planet-picture planet-cover" viewBox="0 0 160 120" aria-hidden="true">
      <path
        className={`is-color-${second.color}`}
        d={blockPath(mouthX, firstY + ROW_HEIGHT, second.length)}
      />
      <path className={`is-color-${first.color}`} d={blockPath(mouthX, firstY, first.length)} />
      <path className={`is-color-${outer.color}`} d={mouthPath(x, outerLength)} />
    </svg>
  );
}
