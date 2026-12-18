import type { ReactNode } from 'react';
import { blockColorVariables } from '../../themes/theme';
import './rail.css';

// A plain block: a notch on top and a tab under it, like the real blocks.
const BLOCK_PATH =
  'M2.5 4.5a2 2 0 0 1 2-2h4l2 2.5h5l2-2.5h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-14l-2 2.5h-5l-2-2.5h-4a2 2 0 0 1-2-2Z';

/** A small block in a palette's colour, so a palette is easy to find in the rail and the side panel.
    With no colour name it is drawn in quiet window colours. */
export function FamilyShape({ colorName }: { colorName: string | undefined }): ReactNode {
  const colors = colorName === undefined ? undefined : blockColorVariables(colorName);
  const style =
    colors === undefined
      ? undefined
      : { fill: `var(${colors.fill})`, stroke: `var(${colors.stroke})` };
  return (
    <svg className="rbs-family-shape" viewBox="0 0 36 24" aria-hidden="true" style={style}>
      <path d={BLOCK_PATH} />
    </svg>
  );
}
