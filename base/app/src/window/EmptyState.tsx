import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';

/** A quiet line that says a list is empty, with a large muted icon above it. */
export function EmptyState({ icon, words }: { icon: IconName; words: string }): ReactNode {
  return (
    <p className="rbs-empty">
      <Icon name={icon} />
      {words}
    </p>
  );
}
