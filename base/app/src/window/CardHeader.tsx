import { useId } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import type { CardMoves, PlaceChange } from './use-card-moves';
import './card.css';

/** One icon button at the end of a card's header. Its name lets focus come back to it after a change. */
export type CardButton = { name: string; icon: IconName; label: string; press: () => void };

type CardHeaderProps = {
  icon: IconName;
  title: string;
  // Undefined when the card can't move: docked, full screen, folded, or on a phone.
  moves: CardMoves | undefined;
  moveHelp: string;
  buttons: CardButton[];
  // Shown between the title and the buttons, like the stage's tabs.
  children?: ReactNode;
};

type CardTitleProps = Pick<CardHeaderProps, 'title' | 'moves' | 'moveHelp'>;

// The title is the card's handle: with keyboard focus on it, arrow keys move the card (09 §4.1).
function CardTitle({ title, moves, moveHelp }: CardTitleProps): ReactNode {
  const helpId = useId();
  if (moves === undefined) {
    return <h2 className="rbs-card-title">{title}</h2>;
  }
  return (
    <>
      <h2
        className="rbs-card-title"
        tabIndex={0}
        aria-describedby={helpId}
        onKeyDown={moves.moveByKey}
      >
        {title}
      </h2>
      <span id={helpId} className="rbs-hidden">
        {moveHelp}
      </span>
    </>
  );
}

// Like the window's other icon buttons, each with a name so focus can come back to it after a change.
function CardButtons({ buttons }: { buttons: CardButton[] }): ReactNode {
  return (
    <div className="rbs-card-buttons">
      {buttons.map((button) => (
        <button
          key={button.name}
          type="button"
          className="rbs-icon-button"
          aria-label={button.label}
          data-tip={button.label}
          data-card-button={button.name}
          onClick={button.press}
        >
          <Icon name={button.icon} />
        </button>
      ))}
    </div>
  );
}

const moveCard: PlaceChange = (start, moveX, moveY) => ({
  ...start,
  x: start.x + moveX,
  y: start.y + moveY,
});

/** A card's header: its icon and name, which move the card, and its buttons. A hidden card folds into just this
    bar (09 §4.1). The stage card and the floating palette bar share it. */
export function CardHeader(props: CardHeaderProps): ReactNode {
  const { moves } = props;

  // A drag that starts on a button or tab is a press, not a move.
  function dragHeader(event: PointerEvent<HTMLElement>): void {
    if (moves === undefined || !(event.target instanceof Element)) return;
    if (event.target.closest('button') !== null) return;
    moves.followPointer(event, moveCard);
  }

  return (
    <div className="rbs-card-header" onPointerDown={dragHeader}>
      <Icon name={props.icon} />
      <CardTitle {...props} />
      {props.children}
      <CardButtons buttons={props.buttons} />
    </div>
  );
}
