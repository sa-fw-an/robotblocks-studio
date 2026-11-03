import type { ReactNode } from 'react';
import { ARM_WIDTH, NOTCH_DEPTH, ROW_HEIGHT, START_CAP_HEIGHT } from '@rbs/plugin-api';
import { BlockShape, blockHeight, blockWidth } from './block-shape';
import type { BlockShapeProps } from './block-shape';
import type { Find } from './window-parts';

// Room round the blocks, so their outlines and the tab under the last one aren't cut off.
const EDGE = 2;

/** Blocks drawn at the block editor's own size. Right to left mirrors them, as the workspace does (08 §4.3). */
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

/** A holder block, like wrap, with forward inside its mouth. */
export function HolderStack(props: { find: Find; words: string; value: string }): ReactNode {
  const holder = { words: props.words, colorName: 'turtle.graphics', value: props.value };
  return (
    <BlockArt
      width={Math.max(blockWidth(holder), ARM_WIDTH + blockWidth(forwardBlock(props.find)))}
      height={blockHeight({ shape: 'holder' })}
    >
      <BlockShape x={0} y={0} {...holder} shape="holder" />
      <BlockShape x={ARM_WIDTH} y={ROW_HEIGHT} {...forwardBlock(props.find)} />
    </BlockArt>
  );
}

/** The same block at its normal size and half as big again, as the block size setting makes it. */
export function BlockSizes({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-row">
      <OneBlock {...forwardBlock(find)} />
      <div className="tour-bigger">
        <OneBlock {...forwardBlock(find)} />
      </div>
    </div>
  );
}

/** Two blocks with the workspace's own dashed selection box drawn round them. */
export function SelectionBox({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-selection">
      <StartStack find={find} />
      <span className="rbs-selection-box" />
    </div>
  );
}
