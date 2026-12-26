import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { PLAYLISTS_OFF } from '../playlist-calls';
import { NO_ANSWER, isWithoutPlanet } from '../planet-request';
import { EmptyState } from './empty-state';
import type { Planet } from './use-planet';

type Words = { icon: IconName; title: string; text: string };

// What went wrong, by its text key. Offline is this computer's side of a server that does not answer.
function wordsFor(problem: string, failedTitle: string): Words {
  if (problem === 'problems.notConnected') {
    return { icon: 'globe', title: 'find.notConnectedTitle', text: problem };
  }
  if (problem === 'problems.off') return { icon: 'globe', title: 'find.offTitle', text: problem };
  if (problem === NO_ANSWER && !navigator.onLine) {
    return { icon: 'alert', title: 'find.offlineTitle', text: 'find.offlineText' };
  }
  return { icon: 'alert', title: failedTitle, text: problem };
}

type ProblemProps = {
  planet: Planet;
  problem: string;
  tryAgain: () => void;
  // The text key that says what did not load.
  failedTitle: string;
};

/** A list or a page with nothing to show because something is wrong: what it is, and Try again when that may help. */
export function ExploreProblem(props: ProblemProps): ReactNode {
  const { planet, problem, tryAgain, failedTitle } = props;
  const find = (key: string) => planet.api.text.find(key);
  const words = wordsFor(problem, failedTitle);
  return (
    <div role="alert">
      <EmptyState icon={words.icon} title={find(words.title)} text={find(words.text)}>
        {!isWithoutPlanet(problem) && problem !== PLAYLISTS_OFF && (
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
