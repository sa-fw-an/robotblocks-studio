import { useId } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import type { PlaceChange } from './card-place';
import type { StageMoves } from './use-stage-moves';
import './card.css';

/** How the title moves the card, and the words that tell a screen reader how. */
type CardHandle = { moves: Pick<StageMoves, 'moveByKey' | 'followPointer'>; help: string };

/** One button at the end of a card's header. Its name lets focus come back to it after a change. With
    `hasWords` it shows its label beside its icon. */
export type CardButton = {
  name: string;
  icon: IconName;
  label: string;
  press: () => void;
  hasWords?: boolean;
};

type CardHeaderProps = {
  icon: IconName;
  title: string;
  // Undefined when the card can't move: docked, full screen, or on a phone.
  handle: CardHandle | undefined;
  buttons: CardButton[];
  // Plugin buttons drawn before the card's own, like the stage window's.
  pieces?: ReactNode;
};

type CardTitleProps = Pick<CardHeaderProps, 'title' | 'handle'>;

// The title is the card's handle: with keyboard focus on it, arrow keys move the card.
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

function WordsButton({ button }: { button: CardButton }): ReactNode {
  return (
    <button
      type="button"
      className="rbs-icon-button rbs-card-words-button"
      aria-label={button.label}
      data-card-button={button.name}
      onClick={button.press}
    >
      <Icon name={button.icon} />
      <span className="rbs-card-button-words">{button.label}</span>
    </button>
  );
}

// Like the window's other icon buttons, each with a name so focus can come back to it after a change.
function CardButtons({ buttons, pieces }: Pick<CardHeaderProps, 'buttons' | 'pieces'>): ReactNode {
  return (
    <div className="rbs-card-buttons">
      {pieces}
      {buttons.map((button) =>
        button.hasWords === true ? (
          <WordsButton key={button.name} button={button} />
        ) : (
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
        ),
      )}
    </div>
  );
}

const moveCard: PlaceChange = (start, moveX, moveY) => ({
  ...start,
  x: start.x + moveX,
  y: start.y + moveY,
});

/** A card's header: its icon and name, which move the card, and its buttons. */
export function CardHeader(props: CardHeaderProps): ReactNode {
  const { handle } = props;

  // A drag that starts on a button is a press, not a move.
  function dragHeader(event: PointerEvent<HTMLElement>): void {
    if (handle === undefined || !(event.target instanceof Element)) return;
    if (event.target.closest('button') !== null) return;
    // A menu a header button opens is drawn on the page, but React still passes its presses up here.
    if (!event.currentTarget.contains(event.target)) return;
    handle.moves.followPointer(event, moveCard);
  }

  return (
    <div className="rbs-card-header" onPointerDown={dragHeader}>
      <Icon name={props.icon} />
      <CardTitle {...props} />
      <CardButtons buttons={props.buttons} pieces={props.pieces} />
    </div>
  );
}
