import type { ReactNode } from 'react';
import { BlockShape, measureBlock } from './block-shape';

// Pictures made of blocks, drawn on a 240 × 140 grid with the block editor's shapes and the theme's block colours.

type Find = (key: string) => string;

/** A Start block holding two blocks: the welcome's and the about slide's picture. */
export function StartStack({ find }: { find: Find }): ReactNode {
  return (
    <g>
      <BlockShape
        x={60}
        y={8}
        words={find('pictureWords.start')}
        colorName="logic.action"
        shape="start"
        mouthHeight={64}
      />
      <BlockShape x={72} y={49} words={find('pictureWords.note')} colorName="music.rhythm" />
      <BlockShape x={72} y={81} words={find('pictureWords.forward')} colorName="turtle.graphics" />
    </g>
  );
}

/** The finished tour: the Start stack with a tick beside it. */
export function DoneStack({ find }: { find: Find }): ReactNode {
  return (
    <g>
      <StartStack find={find} />
      <path d="M 182 70 l 10 10 l 20 -24" className="tour-accent tour-draw" pathLength={1} />
    </g>
  );
}

/** One block with a speech bubble asking what it does. */
export function HelpBubble({ find }: { find: Find }): ReactNode {
  return (
    <g>
      <BlockShape
        x={40}
        y={76}
        words={find('pictureWords.repeat')}
        colorName="logic.flow"
        shape="command"
      />
      <path
        d="M 130 24 h 64 a 8 8 0 0 1 8 8 v 28 a 8 8 0 0 1 -8 8 h -44 l -12 12 v -12 h -8 a 8 8 0 0 1 -8 -8 v -28 a 8 8 0 0 1 8 -8 Z"
        className="tour-card-shape tour-draw"
        pathLength={1}
      />
      <text
        x={162}
        y={46}
        className="tour-label tour-big"
        textAnchor="middle"
        dominantBaseline="central"
      >
        {find('pictureWords.question')}
      </text>
    </g>
  );
}

// What each block does on the stage: a grid, a line that wraps round, or the turtle back home.
function StageMark({ block }: { block: 'wrap' | 'clear' | 'showGrid' }): ReactNode {
  if (block === 'clear') return <circle cx={182} cy={70} r={6} className="tour-accent-fill" />;
  if (block === 'wrap') {
    return (
      <path
        d="M 150 82 L 228 50 M 136 56 L 160 46"
        className="tour-accent tour-draw"
        pathLength={1}
      />
    );
  }
  return (
    <path
      d="M 159 24 v 92 M 182 24 v 92 M 205 24 v 92 M 136 47 h 92 M 136 70 h 92 M 136 93 h 92"
      className="tour-line tour-faint"
    />
  );
}

/** A block with the stage beside it, showing what the block does there. */
export function BlockAndStage({
  find,
  block,
}: {
  find: Find;
  block: 'wrap' | 'clear' | 'showGrid';
}): ReactNode {
  const colorName = block === 'showGrid' ? 'stage.stage' : 'turtle.graphics';
  return (
    <g>
      <BlockShape
        x={12}
        y={54}
        words={find(`pictureWords.${block}`)}
        colorName={colorName}
        shape="command"
      />
      <rect
        x={136}
        y={24}
        width={92}
        height={92}
        rx={10}
        className="tour-card-shape tour-draw"
        pathLength={1}
      />
      <StageMark block={block} />
    </g>
  );
}

/** A block with its menu open, one row lit: Help, Duplicate, Copy or Delete. */
export function BlockMenu({ find, lit }: { find: Find; lit: number | undefined }): ReactNode {
  return (
    <g>
      <BlockShape
        x={20}
        y={24}
        words={find('pictureWords.note')}
        colorName="music.rhythm"
        shape="command"
      />
      <rect
        x={110}
        y={40}
        width={100}
        height={88}
        rx={8}
        className="tour-card-shape tour-draw"
        pathLength={1}
      />
      {[0, 1, 2, 3].map((row) => (
        <g key={row}>
          {row === lit && (
            <rect x={114} y={46 + row * 20} width={92} height={18} rx={4} className="tour-picked" />
          )}
          <path d={`M 124 ${55 + row * 20} h ${50 - (row % 2) * 12}`} className="tour-line" />
        </g>
      ))}
    </g>
  );
}

/** The same block small and big. */
export function BlockSizes({ find }: { find: Find }): ReactNode {
  const words = find('pictureWords.forward');
  return (
    <g>
      <BlockShape x={16} y={54} words={words} colorName="turtle.graphics" shape="command" />
      <g transform={`translate(${28 + measureBlock(words)} 40) scale(1.5)`}>
        <BlockShape x={0} y={0} words={words} colorName="turtle.graphics" shape="command" />
      </g>
    </g>
  );
}

/** A dashed selection box drawn around two blocks. */
export function SelectionBox({ find }: { find: Find }): ReactNode {
  return (
    <g>
      <BlockShape
        x={44}
        y={34}
        words={find('pictureWords.note')}
        colorName="music.rhythm"
        shape="command"
      />
      <BlockShape
        x={100}
        y={76}
        words={find('pictureWords.forward')}
        colorName="turtle.graphics"
        shape="command"
      />
      <rect x={30} y={22} width={182} height={98} rx={6} className="tour-accent tour-dashed" />
    </g>
  );
}

/** The palette bar, with a block dragged out of one palette. */
export function PaletteBar({ find }: { find: Find }): ReactNode {
  const palettes = ['music.rhythm', 'music.pitch', 'logic.flow', 'turtle.graphics'];
  return (
    <g>
      <rect
        x={14}
        y={14}
        width={64}
        height={112}
        rx={10}
        className="tour-card-shape tour-draw"
        pathLength={1}
      />
      {palettes.map((colorName, index) => (
        <rect
          key={colorName}
          x={24}
          y={26 + index * 24}
          width={44}
          height={16}
          rx={4}
          style={{ fill: `var(--block-${colorName.replace('.', '-')}-fill, var(--ui-bg))` }}
        />
      ))}
      <BlockShape
        x={112}
        y={50}
        words={find('pictureWords.note')}
        colorName="music.rhythm"
        shape="command"
      />
      <path d="M 70 58 C 86 58 94 66 106 66" className="tour-accent tour-dashed" />
    </g>
  );
}
