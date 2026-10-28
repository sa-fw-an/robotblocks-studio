import type { ReactNode } from 'react';

// Larger drawings of single things, on a 240 × 140 grid with the theme's window colours.

/** The turtle seen from above, walking up, with the line its pen leaves behind. */
export function Turtle(): ReactNode {
  return (
    <g>
      <path d="M 120 128 V 100" className="tour-accent tour-draw" pathLength={1} />
      <ellipse cx={120} cy={70} rx={26} ry={32} className="tour-picked tour-draw" pathLength={1} />
      <path d="M 120 40 v 60 M 98 60 h 44 M 98 82 h 44" className="tour-line tour-faint" />
      <circle cx={120} cy={30} r={10} className="tour-card-shape tour-draw" pathLength={1} />
      <path
        d="M 96 50 l -12 -8 M 144 50 l 12 -8 M 96 92 l -12 8 M 144 92 l 12 8"
        className="tour-line"
      />
    </g>
  );
}

/** A circle half light and half dark, for the themes. */
export function ThemeCircle(): ReactNode {
  return (
    <g>
      <circle cx={120} cy={70} r={44} className="tour-card-shape tour-draw" pathLength={1} />
      <path d="M 120 26 a 44 44 0 0 1 0 88 Z" className="tour-dark" />
    </g>
  );
}

/** A globe, for the languages. */
export function Globe(): ReactNode {
  return (
    <g>
      <circle cx={120} cy={70} r={46} className="tour-card-shape tour-draw" pathLength={1} />
      <ellipse cx={120} cy={70} rx={20} ry={46} className="tour-line" />
      <path d="M 74 70 h 92 M 82 46 h 76 M 82 94 h 76" className="tour-line" />
      <path
        d="M 120 24 C 150 40 150 100 120 116"
        className="tour-accent tour-draw"
        pathLength={1}
      />
    </g>
  );
}

/** The trash, with an arrow bringing a block back out. */
export function Trash(): ReactNode {
  return (
    <g>
      <path d="M 92 50 h 56 l -6 66 h -44 Z" className="tour-card-shape tour-draw" pathLength={1} />
      <path d="M 84 50 h 72 M 108 40 h 24 v 10 M 110 64 v 40 M 130 64 v 40" className="tour-line" />
      <path
        d="M 160 84 C 190 80 196 50 176 34 M 170 30 l 6 4 l -2 8"
        className="tour-accent tour-draw"
        pathLength={1}
      />
    </g>
  );
}
