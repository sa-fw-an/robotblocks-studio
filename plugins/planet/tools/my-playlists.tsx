import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import { readSession } from '../own-projects';
import { listMyPlaylists } from '../playlist-calls';
import { EmptyState, LoadingCards } from './empty-state';
import { ExploreProblem } from './explore-problem';
import type { Dialog } from './planet-dialogs';
import { PlaylistCard } from './playlist-card';
import { useAsked } from './use-asked';
import type { Planet } from './use-planet';
import { callSignedIn } from './use-sending';

type MyPlaylistsProps = { planet: Planet; ask: (dialog: Dialog) => void };

function NewPlaylistButton({ planet, ask, look }: MyPlaylistsProps & { look: string }): ReactNode {
  return (
    <button
      type="button"
      className={`planet-button ${look}`}
      onClick={() => {
        ask({ kind: 'playlistWords', playlistId: null, start: { name: '', description: '' } });
      }}
    >
      <Icon name="plus" />
      {planet.api.text.find('playlists.new')}
    </button>
  );
}

// Playlists belong to an account, so signed out there are none to show.
function SignInFirst({ planet }: { planet: Planet }): ReactNode {
  const find = (key: string) => planet.api.text.find(key);
  return (
    <EmptyState icon="layers" title={find('screens.playlists')} text={find('playlists.signIn')}>
      <button
        type="button"
        className="planet-button is-primary"
        onClick={() => {
          planet.state.askToSignIn(null);
        }}
      >
        {find('account.signIn')}
      </button>
    </EmptyState>
  );
}

function OwnPlaylists({ planet, ask }: MyPlaylistsProps): ReactNode {
  const find = (key: string) => planet.api.text.find(`playlists.${key}`);
  const { answer, tryAgain } = useAsked(planet, 'mine', () =>
    callSignedIn(planet, (token) => listMyPlaylists(planet.server, token)),
  );
  if (answer === null) return <LoadingCards label={find('loading')} />;
  if (!answer.isOk) {
    return (
      <ExploreProblem
        planet={planet}
        problem={answer.problem}
        failedTitle="playlists.listFailed"
        tryAgain={tryAgain}
      />
    );
  }
  if (answer.value.length === 0) {
    return (
      <EmptyState icon="layers" title={find('emptyTitle')} text={find('empty')}>
        <NewPlaylistButton planet={planet} ask={ask} look="is-primary" />
      </EmptyState>
    );
  }
  return (
    <>
      <div className="planet-filters">
        <NewPlaylistButton planet={planet} ask={ask} look="" />
      </div>
      <ul className="planet-grid">
        {answer.value.map((playlist) => (
          <PlaylistCard key={playlist.id} planet={planet} playlist={playlist} />
        ))}
      </ul>
    </>
  );
}

/** My playlists: the signed-in person's playlists, last changed first, and a way to make one. */
export function MyPlaylists({ planet, ask }: MyPlaylistsProps): ReactNode {
  const session = readSession(planet.state);
  if (session === undefined) return <SignInFirst planet={planet} />;
  // Another person's sign-in starts the list again.
  return <OwnPlaylists key={session.username} planet={planet} ask={ask} />;
}
