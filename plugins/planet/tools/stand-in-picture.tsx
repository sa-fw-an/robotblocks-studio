import type { ReactNode } from 'react';
import {
  ARM_WIDTH,
  END_POINT_DEPTH,
  FOOT_HEIGHT,
  ROW_HEIGHT,
  START_CAP_HEIGHT,
  drawOutline,
} from '@rbs/plugin-api';
import colors from '../colors';

const COLOR_NAMES = Object.keys(colors);
const LENGTHS = [70, 95, 120, 145];
const INNER_BLOCKS = 3;
const START_WIDTH = 130;
const MOUTH_TOP = START_CAP_HEIGHT + ROW_HEIGHT;
const MOUTH_BOTTOM = MOUTH_TOP + INNER_BLOCKS * ROW_HEIGHT;
const START_HEIGHT = MOUTH_BOTTOM + FOOT_HEIGHT + END_POINT_DEPTH;
// The stage's shape, 4 by 3, with room around the blocks.
const VIEW = '-60 -25 280 210';

const START_OUTLINE = drawOutline({
  shape: 'start',
  bodyWidth: START_WIDTH,
  height: START_HEIGHT,
  sockets: [],
  mouths: [{ top: MOUTH_TOP, bottom: MOUTH_BOTTOM }],
});

// The same id always gives the same number.
function numberFrom(id: string): number {
  let sum = 7;
  for (const letter of id) sum = (sum * 31 + (letter.codePointAt(0) ?? 0)) >>> 0;
  return sum;
}

type InnerBlock = { color: string; length: number };

// Each block takes the next digits of the number, and a color the block above it doesn't have.
function planBlocks(id: string): { startColor: string; blocks: InnerBlock[] } {
  let left = numberFrom(id);
  const take = (count: number) => {
    const taken = left % count;
    left = Math.floor(left / count);
    return taken;
  };
  let color = take(COLOR_NAMES.length);
  const startColor = COLOR_NAMES[color] ?? '';
  const blocks = Array.from({ length: INNER_BLOCKS }, () => {
    color = (color + 1 + take(COLOR_NAMES.length - 1)) % COLOR_NAMES.length;
    return { color: COLOR_NAMES[color] ?? '', length: LENGTHS[take(LENGTHS.length)] ?? 0 };
  });
  return { startColor, blocks };
}

function Outline({ color, path, top = 0 }: { color: string; path: string; top?: number }) {
  return (
    <path
      d={path}
      transform={top === 0 ? undefined : `translate(${ARM_WIDTH} ${top})`}
      fill={`var(--block-planet-${color}-fill)`}
      stroke={`var(--block-planet-${color}-stroke)`}
      strokeWidth="1.5"
    />
  );
}

/** What a project without blocks to show gets: a Start block with blocks in it. Its `id` picks their colors and
 * lengths, so each has its own and keeps it. */
export function StandInBlocks({ id }: { id: string }): ReactNode {
  const { startColor, blocks } = planBlocks(id);
  return (
    <svg className="planet-stand-in" viewBox={VIEW} aria-hidden="true">
      <rect
        className="planet-stand-in-back"
        x="-60"
        y="-25"
        width="280"
        height="210"
        fill={`var(--block-planet-${startColor}-fill)`}
      />
      <Outline color={startColor} path={START_OUTLINE} />
      {blocks.map(({ color, length }, place) => (
        <Outline
          key={place}
          color={color}
          top={MOUTH_TOP + place * ROW_HEIGHT}
          path={drawOutline({
            shape: 'command',
            bodyWidth: length,
            height: ROW_HEIGHT,
            sockets: [],
            mouths: [],
          })}
        />
      ))}
    </svg>
  );
}

/** The stand-in in a picture's place on a card. */
export function StandInPicture({ id }: { id: string }): ReactNode {
  return (
    <span className="planet-picture">
      <StandInBlocks id={id} />
    </span>
  );
}
