import type { ReactNode } from 'react';
import {
  BLOCK_FONT_SIZE,
  drawOutline,
  END_POINT_DEPTH,
  FOOT_HEIGHT,
  MIN_BODY_WIDTH,
  MIN_VALUE_BOX_WIDTH,
  PLUG_WIDTH,
  ROW_HEIGHT,
  START_CAP_HEIGHT,
  TEXT_PADDING,
} from '@rbs/plugin-api';
import type { Shape } from '@rbs/plugin-api';

// Words in a picture are guessed at this share of the font size a letter, since nothing is measured.
const LETTER_WIDTH_SHARE = 0.55;
// Chinese, Japanese and Korean letters are as wide as they are tall.
const WIDE_LETTERS = /[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Hangul}]/gu;

/** A block in a picture: its words, its palette's colour name like `logic.flow`, and the value in its one slot, if any. */
export type BlockShapeProps = {
  x: number;
  y: number;
  words: string;
  colorName: string;
  shape?: Extract<Shape, 'start' | 'command' | 'holder'>;
  value?: string;
  // How tall the mouth of a Start or holder is: the blocks inside it.
  mouthHeight?: number;
};

function guessWidth(words: string): number {
  const wide = words.match(WIDE_LETTERS)?.length ?? 0;
  return BLOCK_FONT_SIZE * (wide + (words.length - wide) * LETTER_WIDTH_SHARE);
}

/** How wide a block's body is drawn, by the block editor's rule. */
function measureBlock(words: string, value?: string): number {
  const plugRoom = value === undefined ? 0 : PLUG_WIDTH;
  return Math.ceil(Math.max(MIN_BODY_WIDTH, guessWidth(words) + 2 * TEXT_PADDING + plugRoom));
}

function measureValueBox(value: string): number {
  return (
    PLUG_WIDTH + Math.ceil(Math.max(MIN_VALUE_BOX_WIDTH, guessWidth(value) + 2 * TEXT_PADDING))
  );
}

/** How wide a block is drawn, with the value box in its slot. */
export function blockWidth(props: Pick<BlockShapeProps, 'words' | 'value'>): number {
  const body = measureBlock(props.words, props.value);
  return props.value === undefined ? body : body - PLUG_WIDTH + measureValueBox(props.value);
}

/** How tall a block is drawn, with its cap, mouth, foot and point. */
export function blockHeight(props: Pick<BlockShapeProps, 'shape' | 'mouthHeight'>): number {
  if (props.shape === 'command' || props.shape === undefined) return ROW_HEIGHT;
  const capAndPoint = props.shape === 'start' ? START_CAP_HEIGHT + END_POINT_DEPTH : 0;
  return capAndPoint + ROW_HEIGHT + (props.mouthHeight ?? ROW_HEIGHT) + FOOT_HEIGHT;
}

function outline(props: BlockShapeProps, bodyWidth: number): string {
  const shape = props.shape ?? 'command';
  const top = shape === 'start' ? START_CAP_HEIGHT : 0;
  const hasMouth = shape !== 'command';
  const mouthTop = top + ROW_HEIGHT;
  return drawOutline({
    shape,
    bodyWidth,
    height: blockHeight(props),
    sockets: props.value === undefined ? [] : [{ top, kind: 'plain' }],
    mouths: hasMouth
      ? [{ top: mouthTop, bottom: mouthTop + (props.mouthHeight ?? ROW_HEIGHT) }]
      : [],
  });
}

// The value box sits in the socket, drawn in the window's panel colour like the block editor's.
function ValueBox(props: { value: string; x: number; y: number; stroke: string }): ReactNode {
  const { value, x, y } = props;
  const width = measureValueBox(value);
  const path = drawOutline({
    shape: 'value',
    bodyWidth: width,
    height: ROW_HEIGHT,
    sockets: [],
    mouths: [],
  });
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={path} className="tour-value-box" style={{ stroke: props.stroke }} />
      <text
        x={PLUG_WIDTH + (width - PLUG_WIDTH) / 2}
        y={ROW_HEIGHT / 2}
        className="tour-value-words"
      >
        {value}
      </text>
    </g>
  );
}

/** Draws one block with the block editor's own outline, in its palette's colours from the theme, with its words. */
export function BlockShape(props: BlockShapeProps): ReactNode {
  const bodyWidth = measureBlock(props.words, props.value);
  const colors = props.colorName.replaceAll('.', '-');
  const stroke = `var(--block-${colors}-stroke, var(--ui-border))`;
  const top = props.shape === 'start' ? START_CAP_HEIGHT : 0;
  return (
    <g transform={`translate(${props.x} ${props.y})`}>
      <path
        d={outline(props, bodyWidth)}
        className="tour-block tour-draw"
        pathLength={1}
        style={{
          fill: `var(--block-${colors}-fill, var(--ui-panel))`,
          stroke,
        }}
      />
      <text x={TEXT_PADDING} y={top + ROW_HEIGHT / 2} className="tour-block-words">
        {props.words}
      </text>
      {props.value !== undefined && (
        <ValueBox value={props.value} x={bodyWidth - PLUG_WIDTH} y={top} stroke={stroke} />
      )}
    </g>
  );
}
