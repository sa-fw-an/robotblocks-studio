import type { ReactNode } from 'react';

// Pictures of parts of the window, drawn on a 240 × 140 grid with the theme's window colours.

type RunButton = 'play' | 'stop' | 'step' | 'slow';

const RUN_BUTTONS: readonly RunButton[] = ['play', 'stop', 'step', 'slow'];

function RunIcon({ button, x }: { button: RunButton; x: number }): ReactNode {
  if (button === 'play') return <path d={`M ${x - 7} 60 L ${x + 9} 70 L ${x - 7} 80 Z`} />;
  if (button === 'stop') return <rect x={x - 8} y={62} width={16} height={16} rx={2} />;
  if (button === 'step') {
    return <path d={`M ${x - 9} 61 L ${x + 3} 70 L ${x - 9} 79 Z M ${x + 5} 61 h 4 v 18 h -4 Z`} />;
  }
  return (
    <path d={`M ${x - 10} 70 a 10 10 0 1 1 20 0 M ${x} 70 l 6 -6`} className="tour-icon-line" />
  );
}

/** The run controls, with one button lit: Play, Stop, Step or Slow. */
export function RunBar({ lit }: { lit: RunButton }): ReactNode {
  return (
    <g>
      <rect
        x={24}
        y={46}
        width={192}
        height={48}
        rx={12}
        className="tour-card-shape tour-draw"
        pathLength={1}
      />
      {RUN_BUTTONS.map((button, index) => {
        const x = 54 + index * 44;
        const isLit = button === lit;
        return (
          <g key={button} className={isLit ? 'tour-lit' : 'tour-unlit'}>
            <rect x={x - 18} y={52} width={36} height={36} rx={8} />
            <RunIcon button={button} x={x} />
          </g>
        );
      })}
    </g>
  );
}

/** The stage card with a drawing, and either the full screen corners or the hide mark. */
export function StageCard({ mark }: { mark: 'full' | 'hide' }): ReactNode {
  return (
    <g>
      <rect
        x={50}
        y={22}
        width={140}
        height={96}
        rx={12}
        className="tour-card-shape tour-draw"
        pathLength={1}
      />
      <path d="M 50 42 H 190" className="tour-line" />
      <path d="M 82 96 C 100 54 130 108 158 64" className="tour-accent tour-draw" pathLength={1} />
      {mark === 'full' ? (
        <path
          d="M 170 27 h -4 v 4 M 180 27 h 4 v 4 M 170 37 h -4 v -4 M 180 37 h 4 v -4"
          className="tour-accent"
        />
      ) : (
        <path d="M 166 30 q 9 7 18 0 M 170 34 l -2 3 M 180 34 l 2 3" className="tour-accent" />
      )}
      <path
        d={
          mark === 'full'
            ? 'M 30 12 h -16 v 16 M 210 12 h 16 v 16 M 30 128 h -16 v -16 M 210 128 h 16 v -16'
            : 'M 214 70 h -12 m 6 -6 l -6 6 l 6 6'
        }
        className="tour-accent tour-draw"
        pathLength={1}
      />
    </g>
  );
}

function Page({ x, y }: { x: number; y: number }): ReactNode {
  return (
    <g>
      <path
        d={`M ${x} ${y} h 40 l 14 14 v 56 h -54 Z`}
        className="tour-card-shape tour-draw"
        pathLength={1}
      />
      <path
        d={`M ${x + 10} ${y + 30} h 34 M ${x + 10} ${y + 42} h 34 M ${x + 10} ${y + 54} h 22`}
        className="tour-line"
      />
    </g>
  );
}

/** A page with a mark beside it: a plus for new, a folder for open, an arrow down for save. */
export function ProjectFile({ mark }: { mark: 'new' | 'open' | 'save' }): ReactNode {
  const marks = {
    new: 'M 150 70 h 32 M 166 54 v 32',
    open: 'M 140 58 h 16 l 6 6 h 26 v 32 h -48 Z',
    save: 'M 166 48 v 40 M 152 76 l 14 14 l 14 -14 M 146 100 h 40',
  };
  return (
    <g>
      <Page x={70} y={34} />
      <path d={marks[mark]} className="tour-accent tour-draw" pathLength={1} />
    </g>
  );
}

/** Example projects as a row of cards, each with a little drawing. */
export function ExampleCards(): ReactNode {
  return (
    <g>
      {[0, 1, 2].map((index) => {
        const x = 30 + index * 64;
        return (
          <g key={index}>
            <rect
              x={x}
              y={34}
              width={52}
              height={72}
              rx={8}
              className="tour-card-shape tour-draw"
              pathLength={1}
            />
            <path
              d={`M ${x + 10} ${88 - index * 8} q 16 -${24 + index * 6} 32 0`}
              className="tour-accent"
            />
          </g>
        );
      })}
    </g>
  );
}

/** A list of plugins, each with its on and off switch. */
export function PluginSwitches(): ReactNode {
  return (
    <g>
      <rect
        x={40}
        y={20}
        width={160}
        height={100}
        rx={12}
        className="tour-card-shape tour-draw"
        pathLength={1}
      />
      {[0, 1, 2].map((index) => {
        const y = 40 + index * 30;
        const isOn = index !== 1;
        return (
          <g key={index}>
            <path d={`M 56 ${y + 8} h ${60 - index * 10}`} className="tour-line" />
            <rect
              x={150}
              y={y}
              width={32}
              height={16}
              rx={8}
              className={isOn ? 'tour-accent-fill' : 'tour-soft'}
            />
            <circle cx={isOn ? 174 : 158} cy={y + 8} r={5} className="tour-knob" />
          </g>
        );
      })}
    </g>
  );
}

/** The four preset cards of the welcome, one picked. */
export function PresetCards(): ReactNode {
  return (
    <g>
      {[0, 1, 2, 3].map((index) => (
        <rect
          key={index}
          x={22 + index * 50}
          y={40}
          width={42}
          height={60}
          rx={8}
          className={index === 1 ? 'tour-picked tour-draw' : 'tour-card-shape tour-draw'}
          pathLength={1}
        />
      ))}
    </g>
  );
}

/** The workspace's dotted grid with its menu open. */
export function WorkspaceMenu(): ReactNode {
  return (
    <g>
      <rect
        x={20}
        y={14}
        width={200}
        height={112}
        rx={12}
        className="tour-soft tour-draw"
        pathLength={1}
      />
      <rect
        x={110}
        y={40}
        width={86}
        height={64}
        rx={8}
        className="tour-card-shape tour-draw"
        pathLength={1}
      />
      <path d="M 122 58 h 52 M 122 74 h 40 M 122 90 h 46" className="tour-line" />
      <path d="M 96 30 l 0 18 l 5 -4 l 4 8" className="tour-accent" />
    </g>
  );
}

/** Blocks spread over the workspace, and the frame Home fits them in. */
export function HomeFrame(): ReactNode {
  return (
    <g>
      <rect x={38} y={30} width={40} height={18} rx={4} className="tour-soft" />
      <rect x={150} y={52} width={52} height={18} rx={4} className="tour-soft" />
      <rect x={84} y={92} width={46} height={18} rx={4} className="tour-soft" />
      <path
        d="M 26 38 v -18 h 18 M 214 38 v -18 h -18 M 26 102 v 18 h 18 M 214 102 v 18 h -18"
        className="tour-accent tour-draw"
        pathLength={1}
      />
    </g>
  );
}

/** The F6 and Tab keys. */
export function KeyCaps({ find }: { find: (key: string) => string }): ReactNode {
  return (
    <g>
      <rect
        x={44}
        y={44}
        width={64}
        height={52}
        rx={10}
        className="tour-card-shape tour-draw"
        pathLength={1}
      />
      <rect
        x={124}
        y={44}
        width={76}
        height={52}
        rx={10}
        className="tour-card-shape tour-draw"
        pathLength={1}
      />
      <text x={76} y={70} className="tour-label" textAnchor="middle" dominantBaseline="central">
        {find('pictureWords.keyF6')}
      </text>
      <text x={162} y={70} className="tour-label" textAnchor="middle" dominantBaseline="central">
        {find('pictureWords.keyTab')}
      </text>
    </g>
  );
}
