import type { ReactNode } from 'react';
import { ARM_WIDTH, NOTCH_DEPTH, ROW_HEIGHT, START_CAP_HEIGHT } from '@rbs/plugin-api';
import { BlockShape, blockHeight, blockWidth } from './block-shape';
import type { BlockShapeProps } from './block-shape';
import type { Find } from './window-parts';

// Room round the blocks, so their outlines and the tab under the last one aren't cut off.
const EDGE = 2;

/** Blocks drawn at the block editor's own size. Right to left mirrors them, as the workspace does. */
function BlockArt(props: { width: number; height: number; children: ReactNode }): ReactNode {
  const width = props.width + 2 * EDGE;
  const height = props.height + 2 * EDGE + NOTCH_DEPTH;
  return (
    <svg
      className="tour-blocks"
      width={width}
      height={height}
      viewBox={`${-EDGE} ${-EDGE} ${width} ${height}`}
      aria-hidden="true"
      focusable="false"
    >
      {props.children}
    </svg>
  );
}

/** One block on its own. */
export function OneBlock(props: Omit<BlockShapeProps, 'x' | 'y'>): ReactNode {
  return (
    <BlockArt width={blockWidth(props)} height={blockHeight(props)}>
      <BlockShape x={0} y={0} {...props} />
    </BlockArt>
  );
}

/** `forward 100`, the block most pictures show. */
export function forwardBlock(find: Find): Omit<BlockShapeProps, 'x' | 'y'> {
  return { words: find('pictureWords.forward'), colorName: 'turtle.graphics', value: '100' };
}

/** A Start block holding forward and right: the welcome's and the about slide's picture. */
export function StartStack({ find }: { find: Find }): ReactNode {
  const inner = { x: ARM_WIDTH, y: START_CAP_HEIGHT + ROW_HEIGHT };
  const right = { words: find('pictureWords.right'), colorName: 'turtle.graphics', value: '90' };
  const start = { words: find('pictureWords.start'), colorName: 'logic.action' };
  const height = blockHeight({ shape: 'start', mouthHeight: 2 * ROW_HEIGHT });
  return (
    <BlockArt width={ARM_WIDTH + blockWidth(forwardBlock(find))} height={height}>
      <BlockShape x={0} y={0} {...start} shape="start" mouthHeight={2 * ROW_HEIGHT} />
      <BlockShape {...inner} {...forwardBlock(find)} />
      <BlockShape x={inner.x} y={inner.y + ROW_HEIGHT} {...right} />
    </BlockArt>
  );
}
