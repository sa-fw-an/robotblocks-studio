import { useEffect, useId, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Icon, IconButton } from '@rbs/plugin-api';
import type { ListQuery } from '../explore-calls';
import { leavePlaylist } from '../planet-address';
import type { ListScreen, PageScreen } from '../shown-screens';
import { Explore } from './explore';
import { MyPlaylists } from './my-playlists';
import { MyProjects } from './my-projects';
import type { Dialog } from './planet-dialogs';
import { PlaylistPage } from './playlist-page';
import { useTakeFocus } from './take-focus';
import { trapTab } from './trap-tab';
import type { Planet } from './use-planet';

type PageProps = {
  planet: Planet;
  screen: PageScreen;
  ask: (dialog: Dialog) => void;
  query: ListQuery;
  search: (query: ListQuery) => void;
  showMaker: (username: string) => void;
};

// Long enough for a few words; the server takes up to 100 letters.
const MOST_SEARCH_CHARS = 100;

function ScreenTabs({ planet, screen }: Pick<PageProps, 'planet' | 'screen'>): ReactNode {
  const find = (key: string) => planet.api.text.find(key);
  const screens: ListScreen[] = ['explore', 'mine'];
  if (planet.hasPlaylists) screens.push('playlists');
  return (
    <div className="planet-tabs" role="group" aria-label={find('page.screens')}>
      {screens.map((each) => (
        <button
          key={each}
          type="button"
          aria-pressed={each === screen}
          onClick={() => {
            planet.hush();
            planet.state.show(each);
          }}
        >
          {find(`screens.${each}`)}
        </button>
      ))}
    </div>
  );
}

// The words search when the form is sent, with Enter.
function SearchBox({
  planet,
  query,
  search,
}: {
  planet: Planet;
  query: ListQuery;
  search: (query: ListQuery) => void;
}) {
  const [typed, setTyped] = useState(query.text);
  const label = planet.api.text.find('page.search');
  return (
    <form
      role="search"
      className="planet-search"
      onSubmit={(event) => {
        event.preventDefault();
        search({ ...query, text: typed });
      }}
    >
      <Icon name="search" />
      <input
        type="search"
        value={typed}
        aria-label={label}
        placeholder={label}
        maxLength={MOST_SEARCH_CHARS}
        onChange={(event) => {
          setTyped(event.target.value);
        }}
      />
    </form>
  );
}

// Who is signed in, which opens their account, or Sign in.
function AccountButton({ planet, ask }: Pick<PageProps, 'planet' | 'ask'>): ReactNode {
  const { account } = planet.memory;
  const isSignedIn = account !== null && account.token !== null;
  return (
    <button
      type="button"
      className="planet-button planet-account-button"
      aria-haspopup="dialog"
      aria-label={
        isSignedIn ? `${account.username}, ${planet.api.text.find('account.yours')}` : undefined
      }
      onClick={() => {
        if (isSignedIn) ask({ kind: 'account' });
        else planet.state.askToSignIn(null);
      }}
    >
      <Icon name="people" />
      <span>{isSignedIn ? account.username : planet.api.text.find('account.signIn')}</span>
    </button>
  );
}

type HeaderProps = PageProps & { titleId: string };

function PageHeader({ planet, screen, ask, titleId, query, search }: HeaderProps): ReactNode {
  const find = (key: string) => planet.api.text.find(key);
  return (
    <header className="planet-page-header">
      <span className="planet-brand">
        <Icon name="globe" />
        <h2 id={titleId}>{find('title')}</h2>
      </span>
      <ScreenTabs planet={planet} screen={screen} />
      {screen === 'explore' && (
        <SearchBox key={query.text} planet={planet} query={query} search={search} />
      )}
      <span className="planet-grow" />
      <AccountButton planet={planet} ask={ask} />
      <IconButton
        icon="help"
        label={find('page.tutorial')}
        onClick={() => {
          ask({ kind: 'tutorial' });
        }}
      />
      <button
        type="button"
        className="planet-button planet-page-back"
        data-tip={find('page.back')}
        onClick={() => {
          planet.state.show('nothing');
        }}
      >
        <Icon name="previous" />
        <span>{find('page.back')}</span>
      </button>
    </header>
  );
}

// Escape closes the page, or goes from a playlist, and on a phone from Time travel, back to the list. It must not
// also stop the program.
function pressPageKey(event: KeyboardEvent<HTMLElement>, planet: Planet): void {
  trapTab(event);
  if (event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  const back = event.currentTarget.querySelector<HTMLElement>('.planet-back-to-list');
  if (back?.checkVisibility() === true) back.click();
  else if (planet.shown === 'playlist') leavePlaylist(planet.state);
  else planet.state.show('nothing');
}

function ScreenBody({ planet, screen, ask, query, search, showMaker }: PageProps): ReactNode {
  switch (screen) {
    case 'mine':
      return <MyProjects planet={planet} ask={ask} />;
    case 'playlists':
      return <MyPlaylists planet={planet} ask={ask} />;
    case 'playlist':
      return <PlaylistPage planet={planet} ask={ask} showMaker={showMaker} />;
    default:
      return (
        <Explore
          // Deleting an account takes its projects off Planet, so a change of account asks for the list again.
          key={planet.memory.account?.username}
          planet={planet}
          query={query}
          search={search}
          show={(project) => {
            ask({ kind: 'viewer', project });
          }}
        />
      );
  }
}

function PageBody(props: PageProps): ReactNode {
  return (
    <div className="planet-page-body">
      <p role="status" className="planet-status">
        {props.planet.message}
      </p>
      <ScreenBody {...props} />
    </div>
  );
}

/** The Planet page over the whole window: Explore everyone's projects, My projects with Time travel, My playlists, or
 * one playlist. */
export function PlanetPage(props: PageProps): ReactNode {
  const { planet } = props;
  const titleId = useId();
  const page = useTakeFocus();
  // A task, or another screen, takes away the button that was pressed, and with the focus nowhere, Escape would not close the page.
  useEffect(() => {
    if (document.activeElement === document.body) page.current?.focus();
  }, [page, planet.isBusy, planet.shown, planet.playlist]);
  return (
    <section
      ref={page}
      className="planet-page"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={(event) => {
        pressPageKey(event, planet);
      }}
    >
      <PageHeader {...props} titleId={titleId} />
      <PageBody {...props} />
    </section>
  );
}
