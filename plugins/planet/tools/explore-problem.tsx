import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { NO_ANSWER, isFixedInSettings } from '../planet-request';
import { openServerSettings } from '../planet-state';
import { EmptyState } from './empty-state';
import type { Planet } from './use-planet';

type Words = { icon: IconName; title: string; text: string };

// What went wrong, by its text key. Offline is this computer's side of a server that does not answer.
function wordsFor(problem: string): Words {
  if (problem === 'problems.notConnected') {
    return { icon: 'globe', title: 'find.notConnectedTitle', text: problem };
  }
  if (problem === 'problems.off') return { icon: 'globe', title: 'find.offTitle', text: problem };
  if (problem === NO_ANSWER && !navigator.onLine) {
    return { icon: 'alert', title: 'find.offlineTitle', text: 'find.offlineText' };
  }
  return { icon: 'alert', title: 'find.failedTitle', text: problem };
}

type ProblemProps = { planet: Planet; problem: string; tryAgain: () => void };

/** Explore with no projects to show because something is wrong: what it is, and the button that helps. */
export function ExploreProblem({ planet, problem, tryAgain }: ProblemProps): ReactNode {
  const find = (key: string) => planet.api.text.find(key);
  const words = wordsFor(problem);
  return (
    <div role="alert">
      <EmptyState icon={words.icon} title={find(words.title)} text={find(words.text)}>
        {isFixedInSettings(problem) ? (
          <button
            type="button"
            className="planet-button is-primary"
            onClick={() => {
              openServerSettings(planet.api);
            }}
          >
            <Icon name="settings" />
            {find('page.openSettings')}
          </button>
        ) : (
          <button
            type="button"
            className="planet-button is-primary"
            onClick={(event) => {
              // This button goes away, so the page takes the focus and Escape still closes it.
              event.currentTarget.closest<HTMLElement>('.planet-page')?.focus();
              tryAgain();
            }}
          >
            <Icon name="loop" />
            {find('page.tryAgain')}
          </button>
        )}
      </EmptyState>
    </div>
  );
}
