import type { ReactNode } from 'react';
import { StartStack } from './block-pictures';
import { CardHeaderPicture, PictureButton, word } from './window-parts';
import type { Find } from './window-parts';

// Pictures of the stage. They show the middle of the stage, in stage units, with y going up.

/** What other plugins give the pictures: the turtle's own picture and the stage's background colour. */
export type StageLook = { turtlePicture: string | undefined; background: string | undefined };

// The part of the 1200 × 900 stage the picture shows, round its middle, so the turtle is big enough to see.
const SHOWN_WIDTH = 300;
const SHOWN_HEIGHT = 225;
// The turtle's size and shape on the stage, as the turtle plugin shows it.
const TURTLE_WIDTH = 40;
const TURTLE_HEIGHT = 50;
const GRID_STEP = 50;

type Mark = 'none' | 'line' | 'wrap';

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

// What the program drew: a line forward, or a line that goes off one edge and comes back on the other.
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
  return null;
}

// Where the turtle ends up after each drawing.
const TURTLE_PLACES: Record<Mark, { x: number; y: number; heading: number }> = {
  none: { x: 0, y: 0, heading: 0 },
  line: { x: 0, y: 100, heading: 90 },
  wrap: { x: -91, y: 68, heading: 72 },
};

type StageButton = 'grid' | 'wrap' | 'clear' | 'minimize' | 'maximize';

/** The stage window: its header with the stage's Grid, Wrap and Clear, then minimize and maximize, and what the
    stage shows below. The buttons a slide is about are lit. */
function StageCard(props: {
  find: Find;
  lit: StageButton[];
  background: string | undefined;
  children: ReactNode;
}): ReactNode {
  const { find, lit } = props;
  return (
    <div className="tour-stage">
      <CardHeaderPicture icon="stage" title={word(find, 'stage')}>
        <PictureButton find={find} icon="grid" words="grid" isLit={lit.includes('grid')} />
        <PictureButton find={find} icon="wrapEdges" words="wrap" isLit={lit.includes('wrap')} />
        <PictureButton find={find} icon="eraser" words="clear" isLit={lit.includes('clear')} />
        <PictureButton
          find={find}
          icon="minimize"
          words="minimizeStage"
          isLit={lit.includes('minimize')}
        />
        <PictureButton
          find={find}
          icon="maximize"
          words="maximizeStage"
          isLit={lit.includes('maximize')}
        />
      </CardHeaderPicture>
      <div className="tour-stage-view" style={{ background: props.background }}>
        {props.children}
      </div>
    </div>
  );
}

/** The stage card with the middle of the stage in it: the grid if shown, what the program drew, and the turtle. */
export function StageWithTurtle(props: {
  find: Find;
  look: StageLook;
  mark: Mark;
  hasGrid?: boolean;
  lit?: StageButton[];
}): ReactNode {
  const viewBox = `${-SHOWN_WIDTH / 2} ${-SHOWN_HEIGHT / 2} ${SHOWN_WIDTH} ${SHOWN_HEIGHT}`;
  return (
    <StageCard find={props.find} lit={props.lit ?? []} background={props.look.background}>
      <svg viewBox={viewBox} aria-hidden="true" focusable="false">
        {props.hasGrid === true && <path d={gridLines()} className="tour-grid" />}
        <Drawing mark={props.mark} />
        <Turtle picture={props.look.turtlePicture} {...TURTLE_PLACES[props.mark]} />
      </svg>
    </StageCard>
  );
}

type BlockStageProps = { find: Find; look: StageLook };

/** The stage with minimize and maximize lit, and its chip in the tray, where minimize puts it. */
export function StageAndTray({ find, look }: BlockStageProps): ReactNode {
  return (
    <div className="tour-row">
      <StageWithTurtle find={find} look={look} mark="none" lit={['minimize', 'maximize']} />
      <div className="rbs-tray tour-tray">
        <button type="button" className="rbs-tray-chip">
          <span
            className="rbs-tray-thumbnail tour-tray-thumbnail"
            style={{ background: look.background }}
          />
          <span className="rbs-tray-name">{word(find, 'stage')}</span>
        </button>
      </div>
    </div>
  );
}

/** The stage with Grid, Wrap and Clear lit, a grid behind the drawing and a line that wrapped round its edges. */
export function StageButtons({ find, look }: BlockStageProps): ReactNode {
  return (
    <StageWithTurtle find={find} look={look} mark="wrap" hasGrid lit={['grid', 'wrap', 'clear']} />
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
