import type { ReactNode } from 'react';
import { Icon, pluginIcon } from '@rbs/plugin-api';
import { blockColorVariables } from '../../themes/theme';
import './rail.css';

type PaletteTileProps = { icon: string | undefined; colorName: string | undefined };

/** A palette's icon on a small tile in the colour of its blocks, so a palette is easy to find in the rail and the
    side panel. With no colour name the tile is drawn in quiet window colours. */
export function PaletteTile({ icon, colorName }: PaletteTileProps): ReactNode {
  const colors = colorName === undefined ? undefined : blockColorVariables(colorName);
  const style =
    colors === undefined
      ? undefined
      : {
          background: `var(${colors.fill})`,
          borderColor: `var(${colors.stroke})`,
          color: 'var(--block-text)',
        };
  return (
    <span className="rbs-palette-tile" style={style}>
      <Icon name={pluginIcon(icon)} />
    </span>
  );
}
