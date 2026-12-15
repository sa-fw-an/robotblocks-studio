import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';

type EmptyStateProps = { icon: IconName; title: string; text: string; children?: ReactNode };

/** A quiet middle-of-the-page note when there is nothing to show, with the next thing to do under it. */
export function EmptyState({ icon, title, text, children }: EmptyStateProps): ReactNode {
  return (
    <div className="planet-empty">
      <span className="planet-empty-icon">
        <Icon name={icon} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}

// As many stand-in cards as a wide window shows in two rows.
const LOADING_CARDS = 8;

/** Grey stand-in cards while the projects load, so the page keeps its shape. A screen reader hears `label`. */
export function LoadingCards({ label }: { label: string }): ReactNode {
  return (
    <div className="planet-grid is-loading" role="status" aria-label={label}>
      {Array.from({ length: LOADING_CARDS }, (_card, index) => (
        <div key={index} className="planet-card is-ghost" aria-hidden="true">
          <div className="planet-picture" />
          <div className="planet-card-body">
            <span className="planet-ghost-line" />
            <span className="planet-ghost-line is-short" />
          </div>
        </div>
      ))}
    </div>
  );
}
