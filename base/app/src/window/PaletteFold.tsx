import type { ReactNode } from 'react';
import { CardHeader } from './CardHeader';
import type { CardButton } from './CardHeader';
import './palette-space.css';

type PaletteFoldProps = { title: string; showButton: CardButton };

/** The hidden palette bar, folded into its header bar in the workspace corner, like a hidden stage card (08 §5). */
export function PaletteFold({ title, showButton }: PaletteFoldProps): ReactNode {
  return (
    <div className="rbs-card rbs-palette-card" data-mode="hidden">
      <CardHeader icon="palettes" title={title} handle={undefined} buttons={[showButton]} />
    </div>
  );
}
