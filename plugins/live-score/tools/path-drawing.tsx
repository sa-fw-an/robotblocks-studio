import type { PathText } from '../turtle-path';

type PathDrawingProps = {
  // The path drawn before, in the text colour.
  path: PathText;
  // The newest path, in the accent colour.
  newPath?: PathText;
  viewBox: string;
  size: number;
};

function PathLine({ text, className }: { text: string; className: string }) {
  if (text === '') return null;
  return (
    <path
      className={`live-score-path-line ${className}`}
      d={text}
      vectorEffect="non-scaling-stroke"
    />
  );
}

/** A turtle's path in a small square: pen-down lines solid, pen-up lines faint and dotted. */
export function PathDrawing({ path, newPath, viewBox, size }: PathDrawingProps) {
  return (
    <svg className="live-score-path" width={size} height={size} viewBox={viewBox} aria-hidden>
      <PathLine text={path.down} className="" />
      <PathLine text={path.up} className="is-pen-up" />
      <PathLine text={newPath?.down ?? ''} className="is-new" />
      <PathLine text={newPath?.up ?? ''} className="is-new is-pen-up" />
    </svg>
  );
}
