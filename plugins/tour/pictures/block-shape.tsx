import type { ReactNode } from 'react';

// The block editor's sizes in px (04 §9.1), so a picture's block looks like a block on the workspace.
const ROW_HEIGHT = 32;
const CORNER = 6;
const NOTCH_X = 13;
const NOTCH_WIDTH = 15;
const NOTCH_DEPTH = 3;
const ARM_WIDTH = 12;
const FOOT_WIDTH = 52;
const FOOT_HEIGHT = 21;
const START_CAP = 9;
const TEXT_PADDING = 8;
const FONT_SIZE = 15;
// Words in the picture are guessed at this many px a letter, since nothing is measured.
const LETTER_WIDTH = 8.5;
const MIN_WIDTH = 70;

/** A block in a picture: a Start with a cap, a plain command, or a holder whose mouth is this tall. */
export type BlockShapeProps = {
  x: number;
  y: number;
  words: string;
  // A block colour name, like `logic.flow`: the theme sets its CSS variables (08 §4.1).
  colorName: string;
  shape?: 'start' | 'command' | 'holder';
  mouthHeight?: number;
};

/** How wide a block with these words is drawn. */
export function measureBlock(words: string): number {
  return Math.max(MIN_WIDTH, Math.round(words.length * LETTER_WIDTH + 2 * TEXT_PADDING + NOTCH_X));
}

function corner(x: number, y: number): string {
  return `A ${CORNER} ${CORNER} 0 0 1 ${x} ${y}`;
}

// The top edge, from the left side to the right side: a Start's pointed cap, or the notch.
function topEdge(width: number, top: number, hasCap: boolean): string {
  const notch = hasCap
    ? `H ${NOTCH_X} L ${NOTCH_X + NOTCH_WIDTH / 2} 0 L ${NOTCH_X + NOTCH_WIDTH} ${top}`
    : `H ${NOTCH_X} v ${NOTCH_DEPTH} h ${NOTCH_WIDTH} v ${-NOTCH_DEPTH}`;
  return `M 0 ${top + CORNER} ${corner(CORNER, top)} ${notch} H ${width - CORNER} ${corner(width, top + CORNER)}`;
}

// The mouth's arm goes in from the right side, down the inside, and out along the foot.
function mouthEdge(width: number, mouthTop: number, mouthBottom: number): string {
  return [
    `V ${mouthTop - CORNER} ${corner(width - CORNER, mouthTop)}`,
    `H ${ARM_WIDTH} V ${mouthBottom}`,
    `H ${FOOT_WIDTH - CORNER} ${corner(FOOT_WIDTH, mouthBottom + CORNER)}`,
  ].join(' ');
}

function outline(width: number, props: BlockShapeProps): string {
  const top = props.shape === 'start' ? START_CAP : 0;
  const hasMouth = props.shape === 'start' || props.shape === 'holder';
  const mouthTop = top + ROW_HEIGHT;
  const mouthBottom = mouthTop + (props.mouthHeight ?? ROW_HEIGHT);
  const bottom = hasMouth ? mouthBottom + FOOT_HEIGHT : top + ROW_HEIGHT;
  const right = hasMouth ? FOOT_WIDTH : width;
  const tab = `H ${NOTCH_X + NOTCH_WIDTH} v ${NOTCH_DEPTH} h ${-NOTCH_WIDTH} v ${-NOTCH_DEPTH}`;
  return [
    topEdge(width, top, props.shape === 'start'),
    hasMouth ? mouthEdge(width, mouthTop, mouthBottom) : '',
    `V ${bottom - CORNER} ${corner(right - CORNER, bottom)} ${tab}`,
    `H ${CORNER} ${corner(0, bottom - CORNER)} Z`,
  ].join(' ');
}

/** Draws one block, in its palette's colours from the theme, with its words. */
export function BlockShape(props: BlockShapeProps): ReactNode {
  const width = measureBlock(props.words);
  const colors = props.colorName.replaceAll('.', '-');
  const top = props.shape === 'start' ? START_CAP : 0;
  return (
    <g transform={`translate(${props.x} ${props.y})`}>
      <path
        d={outline(width, props)}
        className="tour-draw"
        pathLength={1}
        style={{
          fill: `var(--block-${colors}-fill, var(--ui-panel))`,
          stroke: `var(--block-${colors}-stroke, var(--ui-border))`,
        }}
      />
      <text
        x={NOTCH_X}
        y={top + ROW_HEIGHT / 2}
        dominantBaseline="central"
        fontSize={FONT_SIZE}
        style={{ fill: 'var(--block-text, var(--ui-text))' }}
      >
        {props.words}
      </text>
    </g>
  );
}
