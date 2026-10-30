import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { CardCorner } from './CardCorner';
import { CardHeader } from './CardHeader';
import type { CardButton } from './CardHeader';
import type { CardPlace } from './card-place';
import { keepPaletteInside } from './palette-card-place';
import { measureArea, useCardMoves } from './use-card-moves';
import type { FitCard } from './use-card-moves';
import './palette-space.css';

type PaletteCardProps = {
  palettes: ReactNode;
  title: string;
  moveHelp: string;
  place: CardPlace | undefined;
  remember: (place: CardPlace) => void;
  buttons: CardButton[];
};

const fitPaletteCard: FitCard = (card, place) => keepPaletteInside(place, measureArea(card));

// Placed in pixels from the workspace's top-left, in either reading direction, like the stage card.
function cardStyle(place: CardPlace | undefined): CSSProperties | undefined {
  if (place === undefined) return undefined;
  return { left: place.x, right: 'auto', top: place.y, width: place.width, height: place.height };
}

/** The palette bar popped out of its side bar: a card over the workspace that moves, resizes and folds like the
    stage card (08 §5, 09 §4.1). Blocks drag out of it just as from the side bar. */
export function PaletteCard(props: PaletteCardProps): ReactNode {
  const [card, setCard] = useState<HTMLElement | null>(null);
  const moves = useCardMoves({
    card,
    place: props.place,
    fit: fitPaletteCard,
    remember: props.remember,
  });
  return (
    <section
      ref={setCard}
      id="rbs-palette-bar"
      className="rbs-card rbs-palette-card"
      data-rbs-target="palette.bar"
      data-mode="card"
      // A failed block behind the card counts as out of view (08 §12).
      data-covers-blocks
      aria-label={props.title}
      data-space
      tabIndex={-1}
      style={cardStyle(moves.shownPlace)}
    >
      <CardHeader
        icon="palettes"
        title={props.title}
        handle={{ moves, help: props.moveHelp }}
        buttons={props.buttons}
      />
      <div className="rbs-palette-scroll">{props.palettes}</div>
      <CardCorner moves={moves} />
    </section>
  );
}
