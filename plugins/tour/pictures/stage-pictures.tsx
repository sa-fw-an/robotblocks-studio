import type { ReactNode } from 'react';
import { HolderStack, OneBlock, StartStack } from './block-pictures';
import { StageCard } from './window-parts';
import type { Find } from './window-parts';

// Pictures of the stage. They show the middle of the stage, in stage units, with y going up (11 §5.3).

/** What other plugins give the pictures: the turtle's own picture and the stage's background colour. */
export type StageLook = { turtlePicture: string | undefined; background: string | undefined };

// The part of the 1200 × 900 stage the picture shows, round its middle, so the turtle is big enough to see.
const SHOWN_WIDTH = 300;
const SHOWN_HEIGHT = 225;
// The turtle's size and shape on the stage, as the turtle plugin shows it (11 §5.3).
const TURTLE_WIDTH = 40;
const TURTLE_HEIGHT = 50;
const GRID_STEP = 50;

type Mark = 'none' | 'line' | 'wrap' | 'grid';

function Turtle(props: { picture: string | undefined; x: number; y: number; heading: number }) {
  if (props.picture === undefined) return null;
  return (
    <image
      href={props.picture}
      x={-TURTLE_WIDTH / 2}
      y={-TURTLE_HEIGHT / 2}
      width={TURTLE_WIDTH}
      height={TURTLE_HEIGHT}
      transform={`translate(${props.x} ${-props.y}) rotate(${props.heading})`}
    />
  );
}

function gridLines(): string {
  const lines: string[] = [];
  for (let x = -SHOWN_WIDTH / 2; x <= SHOWN_WIDTH / 2; x += GRID_STEP)
    lines.push(`M ${x} ${-SHOWN_HEIGHT} V ${SHOWN_HEIGHT}`);
  for (let y = -SHOWN_HEIGHT / 2; y <= SHOWN_HEIGHT / 2; y += GRID_STEP)
    lines.push(`M ${-SHOWN_WIDTH} ${y} H ${SHOWN_WIDTH}`);
  return lines.join(' ');
}

// What the program drew: a line forward, a line that goes off one edge and comes back on the other, or a grid.
function Drawing({ mark }: { mark: Mark }): ReactNode {
  if (mark === 'line')
    return <path d="M 0 0 V -100" className="tour-ink tour-draw" pathLength={1} />;
  if (mark === 'wrap') {
    return (
      <path
        d="M 0 0 L 150 -49 M -150 -49 L -91 -68"
        className="tour-ink tour-draw"
        pathLength={1}
      />
    );
  }
  if (mark === 'grid') return <path d={gridLines()} className="tour-grid" />;
  return null;
}

// Where the turtle ends up after each drawing.
const TURTLE_PLACES: Record<Mark, { x: number; y: number; heading: number }> = {
  none: { x: 0, y: 0, heading: 0 },
  line: { x: 0, y: 100, heading: 90 },
  wrap: { x: -91, y: 68, heading: 72 },
  grid: { x: 0, y: 0, heading: 0 },
};

/** The stage card with the middle of the stage in it: what the program drew and the turtle. */
export function StageWithTurtle(props: {
  find: Find;
  look: StageLook;
  mark: Mark;
  lit?: 'fullScreen' | 'hideStage';
}): ReactNode {
  const viewBox = `${-SHOWN_WIDTH / 2} ${-SHOWN_HEIGHT / 2} ${SHOWN_WIDTH} ${SHOWN_HEIGHT}`;
  return (
    <StageCard find={props.find} lit={props.lit} background={props.look.background}>
      <svg viewBox={viewBox} aria-hidden="true" focusable="false">
        <Drawing mark={props.mark} />
        <Turtle picture={props.look.turtlePicture} {...TURTLE_PLACES[props.mark]} />
      </svg>
    </StageCard>
  );
}

type BlockStageProps = { find: Find; look: StageLook };

/** The wrap block, and a line that goes off one edge of the stage and comes back on the other. */
export function WrapAndStage({ find, look }: BlockStageProps): ReactNode {
  return (
    <div className="tour-row">
      <HolderStack find={find} words={find('pictureWords.wrap')} value={find('pictureWords.on')} />
      <StageWithTurtle find={find} look={look} mark="wrap" />
    </div>
  );
}

/** The show grid block, and the grid it draws behind the drawing. */
export function GridAndStage({ find, look }: BlockStageProps): ReactNode {
  const words = find('pictureWords.showGrid');
  return (
    <div className="tour-row">
      <OneBlock words={words} colorName="stage.stage" value={find('pictureWords.cartesian')} />
      <StageWithTurtle find={find} look={look} mark="grid" />
    </div>
  );
}

/** The clear block, and the stage with nothing drawn and the turtle back home. */
export function ClearAndStage({ find, look }: BlockStageProps): ReactNode {
  return (
    <div className="tour-row">
      <OneBlock words={find('pictureWords.clear')} colorName="turtle.graphics" />
      <StageWithTurtle find={find} look={look} mark="none" />
    </div>
  );
}

/** The finished tour: the Start stack, and what it drew. */
export function StackAndStage({ find, look }: BlockStageProps): ReactNode {
  return (
    <div className="tour-row">
      <StartStack find={find} />
      <StageWithTurtle find={find} look={look} mark="line" />
    </div>
  );
}
