import { useId } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import type { CardMoves, PlaceChange } from './use-card-moves';
import './card.css';

/** How the title moves the card, and the words that tell a screen reader how. */
type CardHandle = { moves: CardMoves; help: string };

/** One icon button at the end of a card's header. Its name lets focus come back to it after a change. */
export type CardButton = { name: string; icon: IconName; label: string; press: () => void };

type CardHeaderProps = {
  icon: IconName;
  title: string;
  // Undefined when the card can't move: docked, full screen, folded, or on a phone.
  handle: CardHandle | undefined;
  buttons: CardButton[];
  // Shown between the title and the buttons, like the stage's tabs.
  children?: ReactNode;
};

type CardTitleProps = Pick<CardHeaderProps, 'title' | 'handle'>;

// The title is the card's handle: with keyboard focus on it, arrow keys move the card (09 §4.1).
function CardTitle({ title, handle }: CardTitleProps): ReactNode {
  const helpId = useId();
  if (handle === undefined) {
    return <h2 className="rbs-card-title">{title}</h2>;
  }
  return (
    <>
      <h2
        className="rbs-card-title"
        tabIndex={0}
        aria-describedby={helpId}
        onKeyDown={handle.moves.moveByKey}
      >
        {title}
      </h2>
      <span id={helpId} className="rbs-hidden">
        {handle.help}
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
  const { handle } = props;

  // A drag that starts on a button or tab is a press, not a move.
  function dragHeader(event: PointerEvent<HTMLElement>): void {
    if (handle === undefined || !(event.target instanceof Element)) return;
    if (event.target.closest('button') !== null) return;
    handle.moves.followPointer(event, moveCard);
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
